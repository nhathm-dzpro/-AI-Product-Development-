import { Prisma } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';

export function errorMiddleware(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  void _next;

  // Handle Prisma unique constraint violation (P2002) -> HTTP 409 Conflict
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      const target = err.meta?.target;
      const fields = Array.isArray(target)
        ? target.join(', ')
        : typeof target === 'string'
        ? target
        : '';
      const message = fields
        ? `Dữ liệu đã tồn tại và bị trùng lặp (${fields}).`
        : 'Dữ liệu đã tồn tại và bị trùng lặp.';
      res.status(409).json({ success: false, message });
      return;
    }

    if (err.code === 'P2025') {
      res.status(404).json({ success: false, message: 'Không tìm thấy bản ghi yêu cầu.' });
      return;
    }
  }

  const status = (err as Error & { statusCode?: number }).statusCode ?? 500;
  const message = status === 500 ? 'Something went wrong' : err.message;
  if (env.nodeEnv !== 'production' && err.stack !== undefined) {
    res.status(status).json({ success: false, message, stack: err.stack });
    return;
  }
  res.status(status).json({ success: false, message });
}
