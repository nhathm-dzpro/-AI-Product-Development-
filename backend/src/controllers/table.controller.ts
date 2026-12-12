import type { Request, Response } from 'express';
import type { TableStatus } from '@prisma/client';
import { prisma } from '../config/database.js';
import type { AuthedRequest } from '../middlewares/auth.middleware.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ok } from '../utils/response.js';

const VALID_TABLE_STATUSES: TableStatus[] = ['AVAILABLE', 'OCCUPIED', 'RESERVED'];

export const getTables = asyncHandler(async (_req: Request, res: Response) => {
  const tables = await prisma.table.findMany({
    orderBy: { tableNumber: 'asc' },
    include: {
      _count: {
        select: {
          orders: {
            where: { status: { in: ['PENDING', 'CONFIRMED'] } },
          },
        },
      },
    },
  });
  res.json(ok(tables));
});

export const getTableById = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as { id: string };
  const table = await prisma.table.findUnique({
    where: { id },
    include: {
      orders: {
        where: { status: { in: ['PENDING', 'CONFIRMED'] } },
        include: { items: { include: { product: true } } },
      },
    },
  });
  if (!table) {
    res.status(404).json({ success: false, message: 'Table not found' });
    return;
  }
  res.json(ok(table));
});

export const createTable = asyncHandler(async (req: Request, res: Response) => {
  const { tableNumber, qrToken } = req.body;
  if (!tableNumber) {
    res.status(400).json({ success: false, message: 'tableNumber is required' });
    return;
  }

  const existing = await prisma.table.findUnique({ where: { tableNumber } });
  if (existing) {
    res.status(409).json({ success: false, message: 'Table number already exists' });
    return;
  }

  const generatedToken =
    qrToken ||
    `qr-${tableNumber.toString().toLowerCase().replace(/[^a-z0-9]/g, '-')}-${Date.now().toString(36)}`;

  const table = await prisma.table.create({
    data: {
      tableNumber,
      qrToken: generatedToken,
      status: 'AVAILABLE',
    },
  });
  res.status(201).json(ok(table));
});

export const resetTableQr = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as { id: string };
  const table = await prisma.table.findUnique({ where: { id } });
  if (!table) {
    res.status(404).json({ success: false, message: 'Table not found' });
    return;
  }

  const cleanNum = table.tableNumber.toLowerCase().replace(/[^a-z0-9]/g, '-') || 'table';
  const newQrToken = `qr-${cleanNum}-${Date.now().toString(36)}`;

  const updated = await prisma.table.update({
    where: { id },
    data: { qrToken: newQrToken },
  });

  res.json(ok(updated));
});

export const updateTable = asyncHandler(async (req: AuthedRequest, res: Response) => {
  const { id } = req.params as { id: string };
  const { status, tableNumber } = req.body as { status?: string; tableNumber?: string };

  if (tableNumber && req.user?.role !== 'ADMIN') {
    res.status(403).json({ success: false, message: 'Chỉ ADMIN mới có quyền đổi tên bàn' });
    return;
  }

  let validatedStatus: TableStatus | undefined;
  if (status !== undefined) {
    const upper = status.trim().toUpperCase() as TableStatus;
    if (!VALID_TABLE_STATUSES.includes(upper)) {
      res.status(400).json({
        success: false,
        message: `Trạng thái bàn không hợp lệ. Chỉ chấp nhận: ${VALID_TABLE_STATUSES.join(', ')}`,
      });
      return;
    }
    validatedStatus = upper;
  }

  const updated = await prisma.table.update({
    where: { id },
    data: {
      ...(validatedStatus ? { status: validatedStatus } : {}),
      ...(tableNumber?.trim() ? { tableNumber: tableNumber.trim() } : {}),
    },
  });

  res.json(ok(updated));
});

export const deleteTable = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as { id: string };
  await prisma.table.delete({ where: { id } });
  res.json(ok({ deleted: true }));
});
