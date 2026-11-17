import { Router } from 'express';
import {
  createOrder,
  getOrderById,
  getOrders,
  updateOrderStatus,
} from '../controllers/order.controller.js';
import { validate } from '../middlewares/validate.middleware.js';
import { createOrderSchema, updateOrderStatusSchema } from '../validators/order.validator.js';

export const orderRoutes = Router();

orderRoutes.get('/', getOrders);
orderRoutes.get('/:id', getOrderById);
orderRoutes.post('/', validate(createOrderSchema), createOrder);
orderRoutes.patch('/:id/status', validate(updateOrderStatusSchema), updateOrderStatus);
orderRoutes.patch('/:id', validate(updateOrderStatusSchema), updateOrderStatus);
orderRoutes.put('/:id', validate(updateOrderStatusSchema), updateOrderStatus);
