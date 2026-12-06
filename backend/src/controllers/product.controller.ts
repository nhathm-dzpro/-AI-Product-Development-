import type { Request, Response } from 'express';
import { prisma } from '../config/database.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ok } from '../utils/response.js';

export const getProducts = asyncHandler(async (req: Request, res: Response) => {
  const categoryId = typeof req.query.categoryId === 'string' ? req.query.categoryId : undefined;
  const status = typeof req.query.status === 'string' ? (req.query.status as 'AVAILABLE' | 'UNAVAILABLE') : undefined;

  const products = await prisma.product.findMany({
    where: {
      ...(categoryId ? { categoryId } : {}),
      ...(status ? { status } : {}),
    },
    include: {
      category: true,
      recipes: {
        include: {
          ingredient: true,
        },
      },
    },
    orderBy: { name: 'asc' },
  });

  res.json(ok(products));
});

export const getProductById = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as { id: string };
  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      category: true,
      recipes: {
        include: {
          ingredient: true,
        },
      },
    },
  });

  if (!product) {
    res.status(404).json({ success: false, message: 'Product not found' });
    return;
  }

  res.json(ok(product));
});

export const createProduct = asyncHandler(async (req: Request, res: Response) => {
  const { name, categoryId, sellingPrice, description, imageUrl, status } = req.body;

  if (!name || !categoryId || sellingPrice === undefined) {
    res.status(400).json({ success: false, message: 'Name, categoryId, and sellingPrice are required' });
    return;
  }

  const product = await prisma.product.create({
    data: {
      name,
      categoryId,
      sellingPrice,
      description,
      imageUrl,
      status: status ?? 'AVAILABLE',
    },
    include: { category: true },
  });

  res.status(201).json(ok(product));
});

export const updateProduct = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as { id: string };
  const { name, categoryId, sellingPrice, description, imageUrl, status } = req.body;

  const product = await prisma.product.update({
    where: { id },
    data: {
      ...(name ? { name } : {}),
      ...(categoryId ? { categoryId } : {}),
      ...(sellingPrice !== undefined ? { sellingPrice } : {}),
      ...(description !== undefined ? { description } : {}),
      ...(imageUrl !== undefined ? { imageUrl } : {}),
      ...(status ? { status } : {}),
    },
    include: { category: true },
  });

  res.json(ok(product));
});

export const deleteProduct = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as { id: string };
  await prisma.product.delete({ where: { id } });
  res.json(ok({ deleted: true }));
});
