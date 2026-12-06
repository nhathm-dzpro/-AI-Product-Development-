import { Router } from 'express';
import { createExpense, getExpenses } from '../controllers/expense.controller.js';

export const expenseRoutes = Router();

expenseRoutes.get('/', getExpenses);
expenseRoutes.post('/', createExpense);
