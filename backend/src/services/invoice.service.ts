import type { InvoicePaymentMethod, PaymentMethod } from '@prisma/client';
import { prisma } from '../config/database.js';
import { HttpError } from './order.service.js';

export type PaymentMethodInput = InvoicePaymentMethod | 'QR_TRANSFER';

export interface CreateInvoiceFromOrderDto {
  orderId: string;
  actorUserId?: string | undefined;
  actorEmail?: string | undefined;
  branchCode?: string | undefined;
  method?: PaymentMethodInput | undefined;
  amountPaid?: number | undefined;
  discountAmount?: number | undefined;
  serviceFee?: number | undefined;
  vatAmount?: number | undefined;
  customerName?: string | null | undefined;
  customerPhone?: string | null | undefined;
  transactionRef?: string | null | undefined;
  note?: string | null | undefined;
}

function normalizePaymentMethodInput(method?: PaymentMethodInput): InvoicePaymentMethod | undefined {
  if (!method) return undefined;
  if (method === 'QR_TRANSFER') return 'BANK_TRANSFER';
  return method;
}

const DEFAULT_BRANCH_CODE = 'CN01';

const invoiceInclude = {
  items: {
    orderBy: { id: 'asc' as const },
  },
  payments: {
    orderBy: { paidAt: 'desc' as const },
  },
  order: {
    select: {
      id: true,
      status: true,
      tableId: true,
      createdAt: true,
      table: {
        select: {
          id: true,
          tableNumber: true,
          status: true,
        },
      },
    },
  },
};

function getVietnamDateKey(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find((p) => p.type === 'year')?.value ?? String(date.getFullYear());
  const month =
    parts.find((p) => p.type === 'month')?.value ?? String(date.getMonth() + 1).padStart(2, '0');
  const day = parts.find((p) => p.type === 'day')?.value ?? String(date.getDate()).padStart(2, '0');

  return `${year}${month}${day}`;
}

function mapOrderPaymentToInvoiceMethod(method: PaymentMethod): InvoicePaymentMethod {
  switch (method) {
    case 'TRANSFER':
      return 'BANK_TRANSFER';
    case 'CARD':
      return 'CARD';
    case 'OTHER':
      return 'EWALLET';
    case 'CASH':
    default:
      return 'CASH';
  }
}

function mapInvoiceMethodToOrderPayment(method: InvoicePaymentMethod): PaymentMethod {
  switch (method) {
    case 'BANK_TRANSFER':
      return 'TRANSFER';
    case 'CARD':
      return 'CARD';
    case 'EWALLET':
      return 'OTHER';
    case 'CASH':
    default:
      return 'CASH';
  }
}

function cleanOptionalText(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export const invoiceService = {
  async createFromOrder(dto: CreateInvoiceFromOrderDto) {
    const branchCode = (dto.branchCode?.trim().toUpperCase() || DEFAULT_BRANCH_CODE);

    return prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: dto.orderId },
        include: {
          table: true,
          user: {
            select: { id: true, name: true, email: true },
          },
          items: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  sellingPrice: true,
                  recipes: {
                    include: {
                      ingredient: true,
                    },
                  },
                },
              },
            },
          },
        },
      });

      if (!order) {
        throw new HttpError(404, 'Order not found');
      }

      if (order.status === 'CANCELLED') {
        throw new HttpError(400, 'Cannot issue invoice for a cancelled order');
      }

      // Idempotency: return existing PAID invoice if already issued for this order
      const existingPaid = await tx.invoice.findFirst({
        where: { orderId: order.id, status: 'PAID' },
        include: invoiceInclude,
        orderBy: { issuedAt: 'desc' },
      });
      if (existingPaid) {
        return existingPaid;
      }

      if (order.items.length === 0) {
        throw new HttpError(400, 'Order has no items to invoice');
      }

      // If staff confirms manual payment before COMPLETED (e.g. prepaid VietQR),
      // execute atomic Recipe BOM stock deduction inside this exact transaction so stock is never skipped.
      if (order.status === 'PENDING' || order.status === 'CONFIRMED') {
        const deductionsMap = new Map<
          string,
          { ingredientId: string; totalQuantity: number; currentPrice: number | null }
        >();

        for (const item of order.items) {
          for (const recipe of item.product.recipes) {
            const qty = Number(recipe.quantity) * item.quantity;
            const existing = deductionsMap.get(recipe.ingredientId);
            if (existing) {
              existing.totalQuantity += qty;
            } else {
              deductionsMap.set(recipe.ingredientId, {
                ingredientId: recipe.ingredientId,
                totalQuantity: qty,
                currentPrice: recipe.ingredient.currentPrice
                  ? Number(recipe.ingredient.currentPrice)
                  : null,
              });
            }
          }
        }

        for (const deduction of deductionsMap.values()) {
          await tx.ingredient.update({
            where: { id: deduction.ingredientId },
            data: { stockQuantity: { decrement: deduction.totalQuantity } },
          });

          await tx.inventoryTransaction.create({
            data: {
              ingredientId: deduction.ingredientId,
              type: 'EXPORT',
              quantity: deduction.totalQuantity,
              ...(deduction.currentPrice !== null
                ? {
                    unitPrice: deduction.currentPrice,
                    totalCost: deduction.currentPrice * deduction.totalQuantity,
                  }
                : {}),
            },
          });
        }
      }

      // Resolve staff name
      let staffName = order.user?.name ?? dto.actorEmail ?? 'Nhân viên thu ngân';
      if (dto.actorUserId) {
        const actor = await tx.user.findUnique({
          where: { id: dto.actorUserId },
          select: { name: true, email: true },
        });
        if (actor?.name) {
          staffName = actor.name;
        } else if (actor?.email) {
          staffName = actor.email;
        }
      }

      const now = new Date();
      const dateKey = getVietnamDateKey(now);
      const prefix = `${branchCode}-INV-${dateKey}-`;

      // Transaction-scoped PostgreSQL advisory lock prevents duplicate daily sequences under concurrency
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${prefix}))`;

      // Find highest sequence for this branch & date across ALL statuses (including CANCELLED)
      const latestDailyInvoices = await tx.invoice.findMany({
        where: {
          branchCode,
          invoiceNumber: { startsWith: prefix },
        },
        select: { invoiceNumber: true },
        orderBy: { invoiceNumber: 'desc' },
        take: 10,
      });

      let maxSequence = 0;
      for (const inv of latestDailyInvoices) {
        const suffix = inv.invoiceNumber.slice(prefix.length);
        const parsed = Number.parseInt(suffix, 10);
        if (Number.isFinite(parsed) && parsed > maxSequence) {
          maxSequence = parsed;
        }
      }
      const nextSequence = maxSequence + 1;
      const invoiceNumber = `${prefix}${String(nextSequence).padStart(4, '0')}`;

      // Hard-snapshot items from OrderItem & Product at sale time
      const invoiceItemsData = order.items.map((item) => {
        const unitPrice = Number(item.unitPrice);
        const lineTotal = Number(item.subtotal);
        return {
          menuItemId: item.productId,
          itemName: item.product.name,
          size: null,
          toppings: null,
          note: cleanOptionalText(item.note),
          quantity: item.quantity,
          unitPrice,
          discount: 0,
          lineTotal,
        };
      });

      const subtotal = invoiceItemsData.reduce((sum, item) => sum + item.lineTotal, 0);
      const discountAmount =
        dto.discountAmount !== undefined ? dto.discountAmount : Number(order.discount);
      const serviceFee = dto.serviceFee ?? 0;
      const vatAmount = dto.vatAmount ?? 0;
      const totalAmount = Math.max(0, subtotal - discountAmount + serviceFee + vatAmount);

      const paymentMethod =
        normalizePaymentMethodInput(dto.method) ??
        mapOrderPaymentToInvoiceMethod(order.paymentMethod);
      const amountPaid = dto.amountPaid !== undefined ? dto.amountPaid : totalAmount;

      if (amountPaid < totalAmount) {
        throw new HttpError(
          400,
          `Amount paid (${amountPaid}) cannot be less than total invoice amount (${totalAmount})`
        );
      }

      const changeAmount = Math.max(0, amountPaid - totalAmount);
      const tableName = order.table?.tableNumber ?? 'Mang về / QR';

      const createdInvoice = await tx.invoice.create({
        data: {
          invoiceNumber,
          branchCode,
          orderId: order.id,
          tableName,
          staffName,
          customerName: cleanOptionalText(dto.customerName),
          customerPhone: cleanOptionalText(dto.customerPhone),
          subtotal,
          discountAmount,
          serviceFee,
          vatAmount,
          totalAmount,
          status: 'PAID',
          note: cleanOptionalText(dto.note),
          issuedAt: now,
          paidAt: now,
          items: {
            create: invoiceItemsData,
          },
          payments: {
            create: {
              method: paymentMethod,
              amountPaid,
              changeAmount,
              transactionRef: cleanOptionalText(dto.transactionRef),
              confirmedBy: staffName,
              paidAt: now,
            },
          },
        },
        include: invoiceInclude,
      });

      // Mark Order as PAID and sync paymentStatus/paymentMethod/totals
      await tx.order.update({
        where: { id: order.id },
        data: {
          status: 'PAID',
          paymentStatus: 'PAID',
          paymentMethod: mapInvoiceMethodToOrderPayment(paymentMethod),
          discount: discountAmount,
          finalAmount: totalAmount,
          updatedAt: now,
        },
      });

      // Release Table back to AVAILABLE when no other open orders remain on that table
      if (order.tableId) {
        const remainingOpenOrders = await tx.order.count({
          where: {
            tableId: order.tableId,
            id: { not: order.id },
            status: { in: ['PENDING', 'CONFIRMED', 'COMPLETED'] },
          },
        });

        if (remainingOpenOrders === 0) {
          await tx.table.update({
            where: { id: order.tableId },
            data: { status: 'AVAILABLE' },
          });
        }
      }

      // Reload order relation so returned table status reflects AVAILABLE
      const finalInvoice = await tx.invoice.findUnique({
        where: { id: createdInvoice.id },
        include: invoiceInclude,
      });

      return finalInvoice ?? createdInvoice;
    });
  },

  async getInvoiceById(id: string) {
    const invoice = await prisma.invoice.findUnique({
      where: { id },
      include: invoiceInclude,
    });

    if (!invoice) {
      throw new HttpError(404, 'Invoice not found');
    }

    return invoice;
  },

  async getInvoiceByOrderId(orderId: string) {
    // Prefer active PAID invoice; otherwise fall back to latest invoice for this order
    const paidInvoice = await prisma.invoice.findFirst({
      where: { orderId, status: 'PAID' },
      include: invoiceInclude,
      orderBy: { issuedAt: 'desc' },
    });

    if (paidInvoice) {
      return paidInvoice;
    }

    const latestInvoice = await prisma.invoice.findFirst({
      where: { orderId },
      include: invoiceInclude,
      orderBy: { issuedAt: 'desc' },
    });

    if (!latestInvoice) {
      throw new HttpError(404, 'Invoice not found for this order');
    }

    return latestInvoice;
  },
};
