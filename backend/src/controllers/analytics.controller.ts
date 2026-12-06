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

export const getAnalytics = asyncHandler(async (req: Request, res: Response) => {
  const rawDays = Number(req.query.days ?? 7);
  const daysCount = Number.isFinite(rawDays) && rawDays > 0 ? Math.min(365, Math.floor(rawDays)) : 7;

  const now = new Date();
  const todayStart = startOfDay(now);
  const rangeStart = startOfDay(new Date(now));
  rangeStart.setDate(rangeStart.getDate() - (daysCount - 1));

  const [earnedOrders, totalOrders, expenses, topOrderItems] = await Promise.all([
    prisma.order.findMany({
      where: {
        status: { in: ['COMPLETED', 'PAID'] },
        createdAt: { gte: rangeStart },
      },
      select: { finalAmount: true, createdAt: true },
    }),
    prisma.order.count({
      where: { createdAt: { gte: rangeStart } },
    }),
    prisma.expense.findMany({
      where: { expenseDate: { gte: rangeStart } },
      select: { amount: true, expenseDate: true },
    }),
    prisma.orderItem.findMany({
      where: {
        order: {
          status: { in: ['COMPLETED', 'PAID'] },
          createdAt: { gte: rangeStart },
        },
      },
      include: {
        product: { select: { id: true, name: true } },
      },
    }),
  ]);

  const totalRevenue = earnedOrders.reduce((acc, o) => acc + Number(o.finalAmount), 0);
  const totalExpenses = expenses.reduce((acc, e) => acc + Number(e.amount), 0);
  const netProfit = totalRevenue - totalExpenses;

  // Daily breakdown for charts (capped to last 7 days if range > 14 or full daysCount if <= 14)
  const chartDays = Math.min(daysCount, 14);
  const dailyMap = new Map<string, { day: string; date: string; revenue: number; expenses: number; orders: number }>();
  for (let i = chartDays - 1; i >= 0; i--) {
    const d = startOfDay(new Date(now));
    d.setDate(d.getDate() - i);
    const key = toDateKey(d);
    dailyMap.set(key, {
      day: chartDays <= 7 ? formatDayLabel(d) : `${d.getDate()}/${d.getMonth() + 1}`,
      date: key,
      revenue: 0,
      expenses: 0,
      orders: 0,
    });
  }

  for (const o of earnedOrders) {
    const key = toDateKey(o.createdAt);
    const entry = dailyMap.get(key);
    if (entry) {
      entry.revenue += Number(o.finalAmount);
      entry.orders += 1;
    }
  }

  for (const e of expenses) {
    const key = toDateKey(e.expenseDate);
    const entry = dailyMap.get(key);
    if (entry) {
      entry.expenses += Number(e.amount);
    }
  }

  // Top products aggregation
  const productMap = new Map<string, { productId: string; name: string; revenue: number; orders: number; quantity: number }>();
  for (const item of topOrderItems) {
    const existing = productMap.get(item.productId);
    const sub = Number(item.subtotal);
    if (existing) {
      existing.revenue += sub;
      existing.orders += 1;
      existing.quantity += item.quantity;
    } else {
      productMap.set(item.productId, {
        productId: item.productId,
        name: item.product.name,
        revenue: sub,
        orders: 1,
        quantity: item.quantity,
      });
    }
  }
  const topProducts = Array.from(productMap.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  const todayKey = toDateKey(todayStart);
  const todayStats = dailyMap.get(todayKey) ?? { revenue: 0, expenses: 0, orders: 0 };

  res.json(
    ok({
      totalOrders,
      completedOrdersCount: earnedOrders.length,
      totalRevenue,
      totalExpenses,
      netProfit,
      today: {
        revenue: todayStats.revenue,
        expenses: todayStats.expenses,
        profit: todayStats.revenue - todayStats.expenses,
        orders: todayStats.orders,
      },
      dailyTrend: Array.from(dailyMap.values()),
      topProducts,
    })
  );
});
