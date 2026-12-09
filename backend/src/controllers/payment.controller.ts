import type { Request, Response } from 'express';
import { prisma } from '../config/database.js';
import { env } from '../config/env.js';
import { verifyToken } from '../utils/jwt.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ok } from '../utils/response.js';

function isAuthorizedStaff(req: Request): boolean {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return false;
  try {
    const payload = verifyToken(header.slice(7));
    return payload.role === 'ADMIN' || payload.role === 'STAFF';
  } catch {
    return false;
  }
}

export const getVietQRForOrder = asyncHandler(async (req: Request, res: Response) => {
  const { orderId } = req.params as { orderId: string };
  if (!orderId) {
    res.status(400).json({ success: false, message: 'Order ID is required' });
    return;
  }

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      table: {
        select: { id: true, tableNumber: true, qrToken: true, status: true },
      },
    },
  });

  if (!order) {
    res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng' });
    return;
  }

  // Authorize either authenticated ADMIN/STAFF (JWT) or Table Guest holding matching table qrToken
  const staffAuthed = isAuthorizedStaff(req);
  const guestToken =
    typeof req.query.token === 'string'
      ? req.query.token.trim()
      : typeof req.query.qrToken === 'string'
      ? req.query.qrToken.trim()
      : '';

  const guestAuthed = Boolean(guestToken && order.table?.qrToken && order.table.qrToken === guestToken);

  if (!staffAuthed && !guestAuthed) {
    res.status(401).json({
      success: false,
      message: 'Vui lòng đăng nhập nhân viên hoặc cung cấp mã QR bàn hợp lệ để lấy mã VietQR',
    });
    return;
  }

  if (order.status === 'CANCELLED') {
    res.status(400).json({ success: false, message: 'Không thể tạo mã VietQR cho đơn hàng đã hủy' });
    return;
  }

  // Resolve receiving bank account:
  // 1. Specific ?bankAccountId=... if requested
  // 2. Default active BankAccount from PostgreSQL (isDefault=true, isActive=true)
  // 3. Fallback to VIETQR_* environment variables only when BankAccount table has no active records
  const requestedBankAccountId =
    typeof req.query.bankAccountId === 'string' ? req.query.bankAccountId.trim() : '';

  let resolvedBankAccountId: string | null = null;
  let bankId = env.vietqr.bankId;
  let bankName = env.vietqr.bankId;
  let accountNo = env.vietqr.accountNo;
  let accountName = env.vietqr.accountName;
  const template = env.vietqr.template;

  if (requestedBankAccountId) {
    const selected = await prisma.bankAccount.findFirst({
      where: { id: requestedBankAccountId, isActive: true },
    });
    if (!selected) {
      res.status(404).json({
        success: false,
        message: 'Tài khoản ngân hàng được chọn không tồn tại hoặc đã bị xóa',
      });
      return;
    }
    resolvedBankAccountId = selected.id;
    bankId = selected.bankId;
    bankName = selected.bankName;
    accountNo = selected.accountNo;
    accountName = selected.accountName;
  } else {
    const defaultAccount = await prisma.bankAccount.findFirst({
      where: { isActive: true },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
    });
    if (defaultAccount) {
      resolvedBankAccountId = defaultAccount.id;
      bankId = defaultAccount.bankId;
      bankName = defaultAccount.bankName;
      accountNo = defaultAccount.accountNo;
      accountName = defaultAccount.accountName;
    }
  }

  if (!bankId || !accountNo) {
    res.status(500).json({
      success: false,
      message: 'Chưa cấu hình tài khoản ngân hàng nhận tiền VietQR',
    });
    return;
  }

  const amount = Math.max(0, Math.round(Number(order.finalAmount || order.totalAmount)));
  const orderCode = order.id.slice(-6).toUpperCase();
  const transferContent = `ALN ${orderCode}`;
  const qrUrl =
    `https://img.vietqr.io/image/${encodeURIComponent(bankId)}-${encodeURIComponent(accountNo)}-${encodeURIComponent(template)}.png` +
    `?amount=${amount}&addInfo=${encodeURIComponent(transferContent)}&accountName=${encodeURIComponent(accountName)}`;

  // IMPORTANT: Strictly read-only. NEVER auto-marks the order as PAID.
  res.json(
    ok({
      orderId: order.id,
      orderCode,
      tableName: order.table?.tableNumber ?? 'Mang về / QR',
      bankAccountId: resolvedBankAccountId,
      bankId,
      bankName,
      accountNo,
      accountName,
      template,
      amount,
      transferContent,
      orderStatus: order.status,
      paymentStatus: order.paymentStatus,
      paymentRequestedAt: order.paymentRequestedAt,
      qrUrl,
    })
  );
});
