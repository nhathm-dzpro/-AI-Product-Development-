import type { Response } from 'express';
import type { AuthedRequest } from '../middlewares/auth.middleware.js';
import { orderService } from '../services/order.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ok } from '../utils/response.js';

export const getOrders = asyncHandler(async (req: AuthedRequest, res: Response) => {
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  const tableId = typeof req.query.tableId === 'string' ? req.query.tableId : undefined;
  const page = req.query.page ? Number(req.query.page) : undefined;
  const limit = req.query.limit ? Number(req.query.limit) : undefined;

  const result = await orderService.listOrders({ status, tableId, page, limit });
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
