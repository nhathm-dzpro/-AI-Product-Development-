import type { Response } from 'express';
import { authService } from '../services/auth.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ok } from '../utils/response.js';
import type { AuthedRequest } from '../middlewares/auth.middleware.js';

export const register = asyncHandler(async (req, res: Response) => {
  const { name, email, phone, password } = req.body as {
    name: string;
    email: string;
    phone?: string;
    password: string;
  };
  const data = await authService.register(name, email, password, phone);
  res.status(201).json(ok(data));
});

export const login = asyncHandler(async (req, res: Response) => {
  const { identifier, email, phone, password } = req.body as {
    identifier?: string;
    email?: string;
    phone?: string;
    password: string;
  };
  const loginId = (identifier ?? email ?? phone ?? '').trim();
  const data = await authService.login(loginId, password);
  res.json(ok(data));
});

export const me = asyncHandler(async (req: AuthedRequest, res: Response) => {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized' });
    return;
  }
  const data = await authService.me(req.user.id);
  res.json(ok(data));
});
