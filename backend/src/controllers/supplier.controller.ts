import type { Request, Response } from 'express';
import { prisma } from '../config/database.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ok } from '../utils/response.js';

export const getSuppliers = asyncHandler(async (_req: Request, res: Response) => {
  const suppliers = await prisma.supplier.findMany({
    orderBy: { name: 'asc' },
  });
  res.json(ok(suppliers));
});

export const getSupplierById = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as { id: string };
  const supplier = await prisma.supplier.findUnique({ where: { id } });
  if (!supplier) {
    res.status(404).json({ success: false, message: 'Supplier not found' });
    return;
  }
  res.json(ok(supplier));
});

export const createSupplier = asyncHandler(async (req: Request, res: Response) => {
  const { name, phone, email, address } = req.body as {
    name?: string;
    phone?: string;
    email?: string;
    address?: string;
  };
  const trimmedName = name?.trim();
  if (!trimmedName) {
    res.status(400).json({ success: false, message: 'Supplier name is required' });
    return;
  }

  const supplier = await prisma.supplier.create({
    data: {
      name: trimmedName,
      phone: phone?.trim() || null,
      email: email?.trim() || null,
      address: address?.trim() || null,
    },
  });
  res.status(201).json(ok(supplier));
});

export const updateSupplier = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as { id: string };
  const { name, phone, email, address } = req.body as {
    name?: string;
    phone?: string;
    email?: string;
    address?: string;
  };

  const existing = await prisma.supplier.findUnique({ where: { id } });
  if (!existing) {
    res.status(404).json({ success: false, message: 'Supplier not found' });
    return;
  }

  const supplier = await prisma.supplier.update({
    where: { id },
    data: {
      ...(name?.trim() ? { name: name.trim() } : {}),
      ...(phone !== undefined ? { phone: phone?.trim() || null } : {}),
      ...(email !== undefined ? { email: email?.trim() || null } : {}),
      ...(address !== undefined ? { address: address?.trim() || null } : {}),
    },
  });
  res.json(ok(supplier));
});

export const deleteSupplier = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as { id: string };
  const existing = await prisma.supplier.findUnique({ where: { id } });
  if (!existing) {
    res.status(404).json({ success: false, message: 'Supplier not found' });
    return;
  }
  await prisma.supplier.delete({ where: { id } });
  res.json(ok({ deleted: true }));
});
