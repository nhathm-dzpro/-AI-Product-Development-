import type { Request, Response } from 'express';
import { prisma } from '../config/database.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ok } from '../utils/response.js';

export const getCategories = asyncHandler(async (_req: Request, res: Response) => {
  const categories = await prisma.category.findMany({
    include: {
      _count: {
        select: { products: true },
      },
    },
    orderBy: { name: 'asc' },
  });
  res.json(ok(categories));
});

export const getCategoryById = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as { id: string };
  const category = await prisma.category.findUnique({
    where: { id },
    include: { products: true },
  });
  if (!category) {
    res.status(404).json({ success: false, message: 'Category not found' });
    return;
  }
  res.json(ok(category));
});

export const createCategory = asyncHandler(async (req: Request, res: Response) => {
  const { name, description } = req.body as { name?: string; description?: string };
  const trimmedName = name?.trim();
  if (!trimmedName) {
    res.status(400).json({ success: false, message: 'Category name is required' });
    return;
  }

  const existing = await prisma.category.findUnique({ where: { name: trimmedName } });
  if (existing) {
    res.status(409).json({ success: false, message: 'Category already exists' });
    return;
  }

  const category = await prisma.category.create({
    data: {
      name: trimmedName,
      description: description?.trim() || null,
    },
  });
  res.status(201).json(ok(category));
});

export const updateCategory = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as { id: string };
  const { name, description } = req.body as { name?: string; description?: string };

  const existing = await prisma.category.findUnique({ where: { id } });
  if (!existing) {
    res.status(404).json({ success: false, message: 'Category not found' });
    return;
  }

  const category = await prisma.category.update({
    where: { id },
    data: {
      ...(name?.trim() ? { name: name.trim() } : {}),
      ...(description !== undefined ? { description: description?.trim() || null } : {}),
    },
  });
  res.json(ok(category));
});

export const deleteCategory = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as { id: string };
  const existing = await prisma.category.findUnique({
    where: { id },
    include: { _count: { select: { products: true } } },
  });
  if (!existing) {
    res.status(404).json({ success: false, message: 'Category not found' });
    return;
  }
  if (existing._count.products > 0) {
    res.status(400).json({ success: false, message: 'Cannot delete category with existing products' });
    return;
  }

  await prisma.category.delete({ where: { id } });
  res.json(ok({ deleted: true }));
});
