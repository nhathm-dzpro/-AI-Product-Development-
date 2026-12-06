import { z } from 'zod';

export const publicMenuSchema = z.object({
  query: z.object({
    token: z.string().optional(),
    qrToken: z.string().optional(),
    tableToken: z.string().optional(),
    table: z.string().optional(),
    tableNumber: z.string().optional(),
  }),
});

export const publicOrderSchema = z.object({
  body: z.object({
    token: z.string().optional(),
    qrToken: z.string().optional(),
    tableToken: z.string().optional(),
    table: z.string().optional(),
    tableId: z.string().optional(),
    tableNumber: z.string().optional(),
    paymentMethod: z.enum(['CASH', 'CARD', 'TRANSFER', 'OTHER']).optional(),
    items: z
      .array(
        z.object({
          productId: z.string().min(1, 'Product ID is required'),
          quantity: z.number().int().positive('Quantity must be a positive integer'),
          note: z.string().max(255, 'Note cannot exceed 255 characters').optional(),
        })
      )
      .min(1, 'Order must have at least one item')
      .max(50, 'Order cannot exceed 50 distinct items'),
  }),
});
