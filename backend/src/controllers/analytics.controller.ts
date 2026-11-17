import type { Request, Response } from 'express';
import { prisma } from '../config/database.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ok } from '../utils/response.js';

export const getAnalytics = asyncHandler(async (_req: Request, res: Response) => {
  const [completedOrders, totalOrders, expenses] = await Promise.all([
    prisma.order.findMany({
      where: { status: 'COMPLETED' },
      select: { finalAmount: true },
    }),
    prisma.order.count(),
    prisma.expense.findMany({
      select: { amount: true },
    }),
  ]);

  const totalRevenue = completedOrders.reduce((acc, o) => acc + Number(o.finalAmount), 0);
  const totalExpenses = expenses.reduce((acc, e) => acc + Number(e.amount), 0);
  const netProfit = totalRevenue - totalExpenses;

  res.json(
    ok({
      totalOrders,
      completedOrdersCount: completedOrders.length,
      totalRevenue,
      totalExpenses,
      netProfit,
    })
  );
});
