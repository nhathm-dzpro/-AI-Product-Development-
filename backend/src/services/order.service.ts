import type { OrderStatus, PaymentMethod } from '@prisma/client';
import { prisma } from '../config/database.js';

export class HttpError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

interface ListOrdersParams {
  status?: string | undefined;
  tableId?: string | undefined;
  fromDate?: string | undefined;
  toDate?: string | undefined;
  search?: string | undefined;
  page?: number | undefined;
  limit?: number | undefined;
}

interface CreateOrderItemDto {
  productId: string;
  quantity: number;
  note?: string | undefined;
}

interface CreateOrderDto {
  userId?: string | undefined;
  tableId?: string | undefined;
  tableNumber?: string | undefined;
  paymentMethod?: PaymentMethod | undefined;
  discount?: number | undefined;
  items: CreateOrderItemDto[];
}

export const orderService = {
  async listOrders(params: ListOrdersParams) {
    const page = Math.max(1, params.page ?? 1);
    const limit = Math.max(1, Math.min(100, params.limit ?? 50));
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};
    if (params.status) {
      const upper = params.status.toUpperCase();
      if (upper === 'COOKING') where.status = 'CONFIRMED';
      else if (upper !== 'ALL') where.status = upper;
    }
    if (params.tableId) {
      where.tableId = params.tableId;
    }
    if (params.fromDate || params.toDate) {
      const createdAtFilter: { gte?: Date; lte?: Date } = {};
      if (params.fromDate) {
        const start = new Date(`${params.fromDate}T00:00:00.000+07:00`);
        if (!Number.isNaN(start.getTime())) createdAtFilter.gte = start;
      }
      if (params.toDate) {
        const end = new Date(`${params.toDate}T23:59:59.999+07:00`);
        if (!Number.isNaN(end.getTime())) createdAtFilter.lte = end;
      }
      if (createdAtFilter.gte || createdAtFilter.lte) {
        where.createdAt = createdAtFilter;
      }
    }
    if (params.search && params.search.trim()) {
      const q = params.search.trim();
      where.OR = [
        { id: { contains: q, mode: 'insensitive' } },
        { table: { tableNumber: { contains: q, mode: 'insensitive' } } },
        { items: { some: { product: { name: { contains: q, mode: 'insensitive' } } } } },
      ];
    }

    const [total, orders] = await Promise.all([
      prisma.order.count({ where }),
      prisma.order.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          table: true,
          user: {
            select: { id: true, name: true, email: true, role: true },
          },
          items: {
            include: {
              product: {
                select: { id: true, name: true, sellingPrice: true, imageUrl: true },
              },
            },
          },
        },
      }),
    ]);

    return {
      orders,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  },

  async getOrderById(id: string) {
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        table: true,
        user: {
          select: { id: true, name: true, email: true, role: true },
        },
        items: {
          include: {
            product: {
              include: {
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
    return order;
  },

  async createOrder(dto: CreateOrderDto) {
    let resolvedTableId = dto.tableId;
    if (!resolvedTableId && dto.tableNumber) {
      const table = await prisma.table.findUnique({
        where: { tableNumber: dto.tableNumber },
      });
      if (table) resolvedTableId = table.id;
    }

    const productIds = Array.from(new Set(dto.items.map((i) => i.productId)));
    const products = await prisma.product.findMany({
      where: { id: { in: productIds } },
    });

    if (products.length !== productIds.length) {
      throw new HttpError(400, 'One or more products not found');
    }

    let totalAmount = 0;
    const orderItems = dto.items.map((item) => {
      const prod = products.find((p) => p.id === item.productId)!;
      const unitPrice = Number(prod.sellingPrice);
      const subtotal = unitPrice * item.quantity;
      const cleanedNote = typeof item.note === 'string' && item.note.trim() ? item.note.trim() : null;
      totalAmount += subtotal;
      return {
        productId: item.productId,
        quantity: item.quantity,
        unitPrice: prod.sellingPrice,
        subtotal,
        note: cleanedNote,
      };
    });

    const discount = dto.discount ?? 0;
    const finalAmount = Math.max(0, totalAmount - discount);

    const [order] = await prisma.$transaction([
      prisma.order.create({
        data: {
          userId: dto.userId ?? null,
          tableId: resolvedTableId ?? null,
          totalAmount,
          discount,
          finalAmount,
          status: 'PENDING',
          paymentMethod: dto.paymentMethod ?? 'CASH',
          items: {
            create: orderItems,
          },
        },
        include: {
          items: {
            include: {
              product: {
                select: { id: true, name: true, sellingPrice: true, imageUrl: true },
              },
            },
          },
          table: true,
          user: {
            select: { id: true, name: true, email: true },
          },
        },
      }),
      ...(resolvedTableId
        ? [
            prisma.table.update({
              where: { id: resolvedTableId },
              data: { status: 'OCCUPIED' },
            }),
          ]
        : []),
    ]);

    return order;
  },

  async updateOrderStatus(orderId: string, rawStatus: string) {
    const normalizedInput = rawStatus.trim().toUpperCase();
    let targetStatus: OrderStatus;

    if (normalizedInput === 'COOKING' || normalizedInput === 'CONFIRMED') {
      targetStatus = 'CONFIRMED';
    } else if (normalizedInput === 'COMPLETED') {
      targetStatus = 'COMPLETED';
    } else if (normalizedInput === 'PAID') {
      targetStatus = 'PAID';
    } else if (normalizedInput === 'PENDING') {
      targetStatus = 'PENDING';
    } else if (normalizedInput === 'CANCELLED') {
      targetStatus = 'CANCELLED';
    } else {
      throw new HttpError(
        400,
        `Invalid status '${rawStatus}'. Allowed statuses: PENDING, COOKING, CONFIRMED, COMPLETED, PAID, CANCELLED`
      );
    }

    // Fetch order with all nested recipe & ingredient data
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        table: true,
        items: {
          include: {
            product: {
              include: {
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

    const orderInclude = {
      table: true,
      user: {
        select: { id: true, name: true, email: true, role: true },
      },
      items: {
        include: {
          product: {
            select: { id: true, name: true, sellingPrice: true, imageUrl: true },
          },
        },
      },
    };

    // 1. COMPLETED: Finish cooking/serving and execute atomic recipe stock deduction
    if (targetStatus === 'COMPLETED') {
      if (order.status === 'COMPLETED' || order.status === 'PAID') {
        throw new HttpError(400, 'Order already completed');
      }
      if (order.status === 'CANCELLED') {
        throw new HttpError(400, 'Cannot complete a cancelled order');
      }

      // Aggregate ingredient deductions across all order items:
      // Deduction Quantity = Recipe.quantity * OrderItem.quantity
      const deductionsMap = new Map<
        string,
        {
          ingredientId: string;
          ingredientName: string;
          totalQuantity: number;
          currentPrice: number | null;
        }
      >();

      for (const item of order.items) {
        for (const recipe of item.product.recipes) {
          const qty = Number(recipe.quantity) * item.quantity;
          const ingId = recipe.ingredientId;
          const existing = deductionsMap.get(ingId);
          if (existing) {
            existing.totalQuantity += qty;
          } else {
            deductionsMap.set(ingId, {
              ingredientId: ingId,
              ingredientName: recipe.ingredient.name,
              totalQuantity: qty,
              currentPrice: recipe.ingredient.currentPrice
                ? Number(recipe.ingredient.currentPrice)
                : null,
            });
          }
        }
      }

      return await prisma.$transaction(async (tx) => {
        for (const deduction of deductionsMap.values()) {
          await tx.ingredient.update({
            where: { id: deduction.ingredientId },
            data: {
              stockQuantity: {
                decrement: deduction.totalQuantity,
              },
            },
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

        return tx.order.update({
          where: { id: orderId },
          data: {
            status: 'COMPLETED',
            updatedAt: new Date(),
          },
          include: orderInclude,
        });
      });
    }

    // 2. PAID: Settle payment and release table back to AVAILABLE when no other open orders remain
    if (targetStatus === 'PAID') {
      if (order.status === 'PAID') {
        throw new HttpError(400, 'Order already paid');
      }
      if (order.status === 'CANCELLED') {
        throw new HttpError(400, 'Cannot pay a cancelled order');
      }
      if (order.status !== 'COMPLETED') {
        throw new HttpError(400, 'Order must be COMPLETED before marking as PAID');
      }

      return await prisma.$transaction(async (tx) => {
        if (order.tableId) {
          const remainingOpenOrders = await tx.order.count({
            where: {
              tableId: order.tableId,
              id: { not: orderId },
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

        return tx.order.update({
          where: { id: orderId },
          data: {
            status: 'PAID',
            paymentStatus: 'PAID',
            updatedAt: new Date(),
          },
          include: orderInclude,
        });
      });
    }

    // 3. CANCELLED: Prevent cancelling completed/paid orders and release table if no active orders remain
    if (targetStatus === 'CANCELLED') {
      if (order.status === 'COMPLETED' || order.status === 'PAID') {
        throw new HttpError(400, 'Cannot cancel a completed or paid order');
      }

      return await prisma.$transaction(async (tx) => {
        if (order.tableId) {
          const remainingOpenOrders = await tx.order.count({
            where: {
              tableId: order.tableId,
              id: { not: orderId },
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

        return tx.order.update({
          where: { id: orderId },
          data: {
            status: 'CANCELLED',
            updatedAt: new Date(),
          },
          include: orderInclude,
        });
      });
    }

    // 4. Other transitions (PENDING, CONFIRMED/COOKING)
    return prisma.order.update({
      where: { id: orderId },
      data: {
        status: targetStatus,
        updatedAt: new Date(),
      },
      include: orderInclude,
    });
  },
};
