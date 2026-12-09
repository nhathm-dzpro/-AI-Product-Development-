import { z } from 'zod';

const invoicePaymentMethodEnum = z.enum([
  'CASH',
  'BANK_TRANSFER',
  'QR_TRANSFER',
  'CARD',
  'EWALLET',
]);

export const createInvoiceFromOrderSchema = z.object({
  params: z.object({
    orderId: z.string().min(1, 'Order ID is required'),
  }),
  body: z
    .object({
      branchCode: z
        .string()
        .trim()
        .min(2)
        .max(16)
        .regex(/^[A-Z0-9_-]+$/i, 'Branch code must be alphanumeric')
        .optional(),
      method: invoicePaymentMethodEnum.optional(),
      paymentMethod: invoicePaymentMethodEnum.optional(),
      amountPaid: z.number().min(0, 'Amount paid cannot be negative').optional(),
      discountAmount: z.number().min(0, 'Discount cannot be negative').optional(),
      serviceFee: z.number().min(0, 'Service fee cannot be negative').optional(),
      vatAmount: z.number().min(0, 'VAT cannot be negative').optional(),
      customerName: z.string().trim().max(120).optional().nullable(),
      customerPhone: z.string().trim().max(30).optional().nullable(),
      transactionRef: z.string().trim().max(120).optional().nullable(),
      note: z.string().trim().max(500).optional().nullable(),
    })
    .optional()
    .default({}),
});

export const invoiceIdParamSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Invoice ID is required'),
  }),
});

export const invoiceByOrderParamSchema = z.object({
  params: z.object({
    orderId: z.string().min(1, 'Order ID is required'),
  }),
});
