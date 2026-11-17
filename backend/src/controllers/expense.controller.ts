import type { Request, Response } from 'express';
import { prisma } from '../config/database.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ok } from '../utils/response.js';

export const getExpenses = asyncHandler(async (_req: Request, res: Response) => {
  const expenses = await prisma.expense.findMany({
    orderBy: { expenseDate: 'desc' },
  });
  res.json(ok(expenses));
});

export const createExpense = asyncHandler(async (req: Request, res: Response) => {
  const { category, description, amount, expenseDate } = req.body;
  if (!category || amount === undefined) {
    res.status(400).json({ success: false, message: 'Category and amount are required' });
    return;
  }

  const expense = await prisma.expense.create({
    data: {
      category,
      description,
      amount,
      expenseDate: expenseDate ? new Date(expenseDate) : new Date(),
    },
  });

  res.status(201).json(ok(expense));
});
