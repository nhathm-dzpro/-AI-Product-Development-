import type { Request, Response } from 'express';
import { prisma } from '../config/database.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ok } from '../utils/response.js';

export const getInventory = asyncHandler(async (_req: Request, res: Response) => {
  const ingredients = await prisma.ingredient.findMany({
    orderBy: { name: 'asc' },
  });

  const withAlerts = ingredients.map((ing) => {
    const qty = Number(ing.stockQuantity);
    const min = Number(ing.minimumStock);
    const stockStatus = qty <= 0 ? 'out_of_stock' : qty <= min ? 'low_stock' : 'in_stock';
    return {
      ...ing,
      isLowStock: qty <= min,
      stockStatus,
    };
  });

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

export const adjustStock = asyncHandler(async (req: Request, res: Response) => {
  const { ingredientId, stockQuantity } = req.body as {
    ingredientId?: string;
    stockQuantity?: number | string;
  };

  const numStock = Number(stockQuantity);
  if (!ingredientId || stockQuantity === undefined || !Number.isFinite(numStock) || numStock < 0) {
    res.status(400).json({ success: false, message: 'Valid ingredientId and non-negative stockQuantity required' });
    return;
  }

  const existing = await prisma.ingredient.findUnique({ where: { id: ingredientId } });
  if (!existing) {
    res.status(404).json({ success: false, message: 'Ingredient not found' });
    return;
  }

  const diff = Number((numStock - Number(existing.stockQuantity)).toFixed(3));
  const [ingredient, transaction] = await prisma.$transaction([
    prisma.ingredient.update({
      where: { id: ingredientId },
      data: { stockQuantity: numStock },
    }),
    prisma.inventoryTransaction.create({
      data: {
        ingredientId,
        type: 'ADJUSTMENT',
        quantity: diff,
      },
    }),
  ]);

  res.json(ok({ ingredient, transaction }));
});
