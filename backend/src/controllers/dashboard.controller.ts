import type { Request, Response } from 'express';
import { prisma } from '../config/database.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ok } from '../utils/response.js';

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function formatDayLabel(date: Date): string {
  const days = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  return days[date.getDay()] ?? '';
}

function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const getDashboardSummary = asyncHandler(async (_req: Request, res: Response) => {
  const now = new Date();
  const todayStart = startOfDay(now);
  const sevenDaysAgo = startOfDay(new Date(now));
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

  const [
    earnedOrders7d,
    todayEarnedOrders,
    todayExpenses,
    todayOrdersCount,
    pendingOrdersCount,
    cookingOrdersCount,
    allIngredients,
    recentOrders,
    tables,
  ] = await Promise.all([
    prisma.order.findMany({
      where: {
        status: { in: ['COMPLETED', 'PAID'] },
        createdAt: { gte: sevenDaysAgo },
      },
      select: { finalAmount: true, createdAt: true },
    }),
    prisma.order.findMany({
      where: {
        status: { in: ['COMPLETED', 'PAID'] },
        createdAt: { gte: todayStart },
      },
      select: { finalAmount: true },
    }),
    prisma.expense.findMany({
      where: { expenseDate: { gte: todayStart } },
      select: { amount: true },
    }),
    prisma.order.count({ where: { createdAt: { gte: todayStart } } }),
    prisma.order.count({ where: { status: 'PENDING' } }),
    prisma.order.count({ where: { status: 'CONFIRMED' } }),
    prisma.ingredient.findMany({ orderBy: { stockQuantity: 'asc' } }),
    prisma.order.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: {
        table: true,
        items: {
          include: {
            product: { select: { id: true, name: true, sellingPrice: true } },
          },
        },
      },
    }),
    prisma.table.findMany({ select: { id: true, status: true } }),
  ]);

  const todayRevenue = todayEarnedOrders.reduce((sum, o) => sum + Number(o.finalAmount), 0);
  const todayExpenseTotal = todayExpenses.reduce((sum, e) => sum + Number(e.amount), 0);
  const todayProfit = todayRevenue - todayExpenseTotal;

  // Build 7-day chart array
  const dayMap = new Map<string, { day: string; date: string; revenue: number; orders: number }>();
  for (let i = 6; i >= 0; i--) {
    const d = startOfDay(new Date(now));
    d.setDate(d.getDate() - i);
    const key = toDateKey(d);
    dayMap.set(key, { day: formatDayLabel(d), date: key, revenue: 0, orders: 0 });
  }
  for (const o of earnedOrders7d) {
    const entry = dayMap.get(toDateKey(o.createdAt));
    if (entry) {
      entry.revenue += Number(o.finalAmount);
      entry.orders += 1;
    }
  }

  const lowStockItems = allIngredients
    .filter((ing) => Number(ing.stockQuantity) <= Number(ing.minimumStock))
    .map((ing) => ({
      id: ing.id,
      name: ing.name,
      unit: ing.unit,
      stockQuantity: Number(ing.stockQuantity),
      minimumStock: Number(ing.minimumStock),
      status: Number(ing.stockQuantity) <= 0 ? 'out_of_stock' : 'low_stock',
    }));

  const occupiedTables = tables.filter((t) => t.status === 'OCCUPIED').length;

  res.json(
    ok({
      todayRevenue,
      todayExpenses: todayExpenseTotal,
      todayProfit,
      todayOrdersCount,
      pendingOrdersCount,
      cookingOrdersCount,
      occupiedTables,
      totalTables: tables.length,
      weeklyRevenue: Array.from(dayMap.values()),
      lowStockItems,
      recentOrders,
    })
  );
});
