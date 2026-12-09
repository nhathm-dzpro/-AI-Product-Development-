import { z } from 'zod';

export const createOrderSchema = z.object({
  body: z.object({
    tableId: z.string().optional(),
    tableNumber: z.string().optional(),
    paymentMethod: z.enum(['CASH', 'CARD', 'TRANSFER', 'OTHER']).optional(),
    discount: z.number().min(0).optional(),
    items: z
      .array(
        z.object({
          productId: z.string().min(1, 'Product ID is required'),
          quantity: z.number().int().positive('Quantity must be positive integer'),
          note: z.string().max(255, 'Note cannot exceed 255 characters').optional(),
        })
      )
      .min(1, 'Order must contain at least one item'),
  }),
});

export const updateOrderStatusSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Order ID is required'),
  }),
  body: z.object({
    status: z.string().min(1, 'Status is required'),
  }),
});

export const payOrderSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Order ID is required'),
  }),
  body: z
    .object({
      paymentMethod: z
        .enum(['CASH', 'QR_TRANSFER', 'BANK_TRANSFER', 'CARD', 'EWALLET'])
        .optional(),
      method: z.enum(['CASH', 'QR_TRANSFER', 'BANK_TRANSFER', 'CARD', 'EWALLET']).optional(),
      amountPaid: z.number().min(0).optional(),
      transactionRef: z.string().trim().max(120).optional().nullable(),
      note: z.string().trim().max(500).optional().nullable(),
    })
    .optional()
    .default({}),
});
