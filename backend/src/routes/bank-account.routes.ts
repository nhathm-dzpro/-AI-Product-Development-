import { Router } from 'express';
import {
  createBankAccount,
  deleteBankAccount,
  listBankAccounts,
  setDefaultBankAccount,
} from '../controllers/bank-account.controller.js';
import { requireRole } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  bankAccountIdParamSchema,
  createBankAccountSchema,
} from '../validators/bank-account.validator.js';

export const bankAccountRoutes = Router();

// ADMIN & STAFF can read active receiving accounts (e.g. cashier quick switch during payment)
bankAccountRoutes.get('/', requireRole(['ADMIN', 'STAFF']), listBankAccounts);

// Strictly ADMIN only for create / set default / delete
bankAccountRoutes.post(
  '/',
  requireRole(['ADMIN']),
  validate(createBankAccountSchema),
  createBankAccount
);
bankAccountRoutes.patch(
  '/:id/default',
  requireRole(['ADMIN']),
  validate(bankAccountIdParamSchema),
  setDefaultBankAccount
);
bankAccountRoutes.delete(
  '/:id',
  requireRole(['ADMIN']),
  validate(bankAccountIdParamSchema),
  deleteBankAccount
);
