import type { Request, Response } from 'express';
import { prisma } from '../config/database.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ok } from '../utils/response.js';

export const getRecipes = asyncHandler(async (req: Request, res: Response) => {
  const productId = typeof req.query.productId === 'string' ? req.query.productId : undefined;

  const recipes = await prisma.recipe.findMany({
    where: productId ? { productId } : {},
    include: {
      product: { select: { id: true, name: true, sellingPrice: true } },
      ingredient: { select: { id: true, name: true, unit: true, stockQuantity: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  res.json(ok(recipes));
});

export const createRecipe = asyncHandler(async (req: Request, res: Response) => {
  const { productId, ingredientId, quantity } = req.body;

  if (!productId || !ingredientId || quantity === undefined || Number(quantity) <= 0) {
    res.status(400).json({ success: false, message: 'Valid productId, ingredientId, and positive quantity required' });
    return;
  }

  const recipe = await prisma.recipe.upsert({
    where: {
      productId_ingredientId: { productId, ingredientId },
    },
    update: {
      quantity: Number(quantity),
    },
    create: {
      productId,
      ingredientId,
      quantity: Number(quantity),
    },
    include: {
      product: true,
      ingredient: true,
    },
  });

  res.status(201).json(ok(recipe));
});

export const deleteRecipe = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as { id: string };
  await prisma.recipe.delete({ where: { id } });
  res.json(ok({ deleted: true }));
});
