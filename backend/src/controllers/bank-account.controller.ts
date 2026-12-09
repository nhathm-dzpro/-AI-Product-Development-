import type { Response } from 'express';
import type { AuthedRequest } from '../middlewares/auth.middleware.js';
import { bankAccountService } from '../services/bank-account.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ok } from '../utils/response.js';

export const listBankAccounts = asyncHandler(async (_req: AuthedRequest, res: Response) => {
  const accounts = await bankAccountService.listActive();
  res.json(ok(accounts));
});

export const createBankAccount = asyncHandler(async (req: AuthedRequest, res: Response) => {
  const { bankId, bankName, accountNo, accountName, isDefault } = req.body as {
    bankId: string;
    bankName: string;
    accountNo: string;
    accountName: string;
    isDefault?: boolean;
  };

  const created = await bankAccountService.create({
    bankId,
    bankName,
    accountNo,
    accountName,
    isDefault,
  });

  res.status(201).json(ok(created));
});

export const setDefaultBankAccount = asyncHandler(async (req: AuthedRequest, res: Response) => {
  const { id } = req.params as { id: string };
  const updated = await bankAccountService.setDefault(id);
  res.json(ok(updated));
});

export const deleteBankAccount = asyncHandler(async (req: AuthedRequest, res: Response) => {
  const { id } = req.params as { id: string };
  const result = await bankAccountService.remove(id);
  res.json(ok(result));
});
