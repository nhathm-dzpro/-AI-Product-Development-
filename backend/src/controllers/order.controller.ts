import type { Response } from 'express';
import type { AuthedRequest } from '../middlewares/auth.middleware.js';
import { invoiceService, type PaymentMethodInput } from '../services/invoice.service.js';
import { orderService } from '../services/order.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ok } from '../utils/response.js';

export const getOrders = asyncHandler(async (req: AuthedRequest, res: Response) => {
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  const tableId = typeof req.query.tableId === 'string' ? req.query.tableId : undefined;
  const fromDate = typeof req.query.fromDate === 'string' ? req.query.fromDate : undefined;
  const toDate = typeof req.query.toDate === 'string' ? req.query.toDate : undefined;
  const search = typeof req.query.search === 'string' ? req.query.search : undefined;
  const page = req.query.page ? Number(req.query.page) : undefined;
  const limit = req.query.limit ? Number(req.query.limit) : undefined;

  const result = await orderService.listOrders({
    status,
    tableId,
    fromDate,
    toDate,
    search,
    page,
    limit,
  });
  res.json(ok(result));
});

export const getOrderById = asyncHandler(async (req: AuthedRequest, res: Response) => {
  const { id } = req.params as { id: string };
  const order = await orderService.getOrderById(id);
  res.json(ok(order));
});

export const createOrder = asyncHandler(async (req: AuthedRequest, res: Response) => {
  const { tableId, tableNumber, paymentMethod, discount, items } = req.body;
  const order = await orderService.createOrder({
    userId: req.user?.id,
    tableId,
    tableNumber,
    paymentMethod,
    discount,
    items,
  });
  res.status(201).json(ok(order));
});

export const updateOrderStatus = asyncHandler(async (req: AuthedRequest, res: Response) => {
  const { id } = req.params as { id: string };
  const { status } = req.body as { status: string };

  const updatedOrder = await orderService.updateOrderStatus(id, status);
  res.json(ok(updatedOrder));
});

/**
 * Manual payment confirmation by authenticated ADMIN / STAFF.
 * Supports CASH, QR_TRANSFER (VietQR / MoMo), BANK_TRANSFER, CARD, EWALLET.
 */
export const payOrder = asyncHandler(async (req: AuthedRequest, res: Response) => {
  const { id } = req.params as { id: string };
  const body = (req.body ?? {}) as {
    paymentMethod?: PaymentMethodInput;
    method?: PaymentMethodInput;
    amountPaid?: number;
    transactionRef?: string | null;
    note?: string | null;
  };

  const invoice = await invoiceService.createFromOrder({
    orderId: id,
    actorUserId: req.user?.id,
    actorEmail: req.user?.email,
    method: body.paymentMethod ?? body.method,
    amountPaid: body.amountPaid,
    transactionRef: body.transactionRef,
    note: body.note,
  });

  res.status(200).json(ok(invoice));
});
