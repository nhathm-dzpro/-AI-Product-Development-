import type { Request, Response } from 'express';
import { prisma } from '../config/database.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ok } from '../utils/response.js';

function withStockStatus<T extends { stockQuantity: unknown; minimumStock: unknown }>(item: T) {
  const qty = Number(item.stockQuantity);
  const min = Number(item.minimumStock);
  const stockStatus = qty <= 0 ? 'out_of_stock' : qty <= min ? 'low_stock' : 'in_stock';
  return {
    ...item,
    isLowStock: qty <= min,
    stockStatus,
  };
}

export const getIngredients = asyncHandler(async (_req: Request, res: Response) => {
  const ingredients = await prisma.ingredient.findMany({
    orderBy: { name: 'asc' },
  });
  res.json(ok(ingredients.map(withStockStatus)));
});

export const getIngredientById = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as { id: string };
  const ingredient = await prisma.ingredient.findUnique({
    where: { id },
    include: {
      recipes: { include: { product: { select: { id: true, name: true } } } },
      transactions: { orderBy: { createdAt: 'desc' }, take: 20 },
    },
  });
  if (!ingredient) {
    res.status(404).json({ success: false, message: 'Ingredient not found' });
    return;
  }
  res.json(ok(withStockStatus(ingredient)));
});

export const createIngredient = asyncHandler(async (req: Request, res: Response) => {
  const { name, unit, currentPrice, stockQuantity, minimumStock } = req.body as {
    name?: string;
    unit?: string;
    currentPrice?: number | string;
    stockQuantity?: number | string;
    minimumStock?: number | string;
  };

  const trimmedName = name?.trim();
  const trimmedUnit = unit?.trim();
  if (!trimmedName || !trimmedUnit) {
    res.status(400).json({ success: false, message: 'Name and unit are required' });
    return;
  }

  const existing = await prisma.ingredient.findUnique({ where: { name: trimmedName } });
  if (existing) {
    res.status(409).json({ success: false, message: 'Ingredient name already exists' });
    return;
  }

  const numPrice = currentPrice !== undefined ? Number(currentPrice) : 0;
  const numStock = stockQuantity !== undefined ? Number(stockQuantity) : 0;
  const numMin = minimumStock !== undefined ? Number(minimumStock) : 0;

  if (numPrice < 0 || numStock < 0 || numMin < 0) {
    res.status(400).json({ success: false, message: 'Price and stock values cannot be negative' });
    return;
  }

  const created = await prisma.$transaction(async (tx) => {
    const ing = await tx.ingredient.create({
      data: {
        name: trimmedName,
        unit: trimmedUnit,
        currentPrice: numPrice,
        stockQuantity: numStock,
        minimumStock: numMin,
      },
    });

    if (numStock > 0) {
      await tx.inventoryTransaction.create({
        data: {
          ingredientId: ing.id,
          type: 'IMPORT',
          quantity: numStock,
          unitPrice: numPrice,
          totalCost: numPrice * numStock,
        },
      });
    }

    return ing;
  });

  res.status(201).json(ok(withStockStatus(created)));
});

export const updateIngredient = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as { id: string };
  const { name, unit, currentPrice, stockQuantity, minimumStock } = req.body as {
    name?: string;
    unit?: string;
    currentPrice?: number | string;
    stockQuantity?: number | string;
    minimumStock?: number | string;
  };

  const existing = await prisma.ingredient.findUnique({ where: { id } });
  if (!existing) {
    res.status(404).json({ success: false, message: 'Ingredient not found' });
    return;
  }

  const updated = await prisma.$transaction(async (tx) => {
    const newStock = stockQuantity !== undefined ? Number(stockQuantity) : undefined;
    const ing = await tx.ingredient.update({
      where: { id },
      data: {
        ...(name?.trim() ? { name: name.trim() } : {}),
        ...(unit?.trim() ? { unit: unit.trim() } : {}),
        ...(currentPrice !== undefined ? { currentPrice: Number(currentPrice) } : {}),
        ...(newStock !== undefined ? { stockQuantity: newStock } : {}),
        ...(minimumStock !== undefined ? { minimumStock: Number(minimumStock) } : {}),
      },
    });

    if (newStock !== undefined && newStock !== Number(existing.stockQuantity)) {
      const diff = Math.abs(newStock - Number(existing.stockQuantity));
      await tx.inventoryTransaction.create({
        data: {
          ingredientId: id,
          type: 'ADJUSTMENT',
          quantity: diff,
        },
      });
    }

    return ing;
  });

  res.json(ok(withStockStatus(updated)));
});

export const deleteIngredient = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as { id: string };
  const existing = await prisma.ingredient.findUnique({
    where: { id },
    include: { _count: { select: { recipes: true, transactions: true } } },
  });
  if (!existing) {
    res.status(404).json({ success: false, message: 'Ingredient not found' });
    return;
  }
  if (existing._count.recipes > 0 || existing._count.transactions > 0) {
    res.status(400).json({
      success: false,
      message: 'Cannot delete ingredient referenced by recipes or inventory transactions',
    });
    return;
  }

  await prisma.ingredient.delete({ where: { id } });
  res.json(ok({ deleted: true }));
});
