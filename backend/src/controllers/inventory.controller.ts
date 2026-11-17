import type { Request, Response } from 'express';
import { prisma } from '../config/database.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ok } from '../utils/response.js';

export const getInventory = asyncHandler(async (_req: Request, res: Response) => {
  const ingredients = await prisma.ingredient.findMany({
    orderBy: { name: 'asc' },
  });

  const withAlerts = ingredients.map((ing) => ({
    ...ing,
    isLowStock: Number(ing.stockQuantity) <= Number(ing.minimumStock),
  }));

  res.json(ok(withAlerts));
});

export const getTransactions = asyncHandler(async (_req: Request, res: Response) => {
  const transactions = await prisma.inventoryTransaction.findMany({
    include: {
      ingredient: {
        select: { id: true, name: true, unit: true },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });

  res.json(ok(transactions));
});

export const stockIntake = asyncHandler(async (req: Request, res: Response) => {
  const { ingredientId, quantity, unitPrice } = req.body;

  if (!ingredientId || quantity === undefined || Number(quantity) <= 0) {
    res.status(400).json({ success: false, message: 'Valid ingredientId and positive quantity required' });
    return;
  }

  const numQty = Number(quantity);
  const numPrice = unitPrice !== undefined ? Number(unitPrice) : undefined;

  const [ingredient, transaction] = await prisma.$transaction([
    prisma.ingredient.update({
      where: { id: ingredientId },
      data: {
        stockQuantity: { increment: numQty },
        ...(numPrice !== undefined ? { currentPrice: numPrice } : {}),
      },
    }),
    prisma.inventoryTransaction.create({
      data: {
        ingredientId,
        type: 'IMPORT',
        quantity: numQty,
        ...(numPrice !== undefined
          ? {
              unitPrice: numPrice,
              totalCost: numPrice * numQty,
            }
          : {}),
      },
    }),
  ]);

  res.status(201).json(ok({ ingredient, transaction }));
});
