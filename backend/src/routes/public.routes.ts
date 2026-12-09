import { Router } from 'express';
import {
  getPublicMenu,
  requestPublicPaymentConfirmation,
  submitPublicOrder,
} from '../controllers/public.controller.js';
import { validate } from '../middlewares/validate.middleware.js';
import { publicMenuSchema, publicOrderSchema } from '../validators/public.validator.js';

export const publicRoutes = Router();

publicRoutes.get('/menu', validate(publicMenuSchema), getPublicMenu);
publicRoutes.post('/orders', validate(publicOrderSchema), submitPublicOrder);
publicRoutes.post(
  '/orders/:orderId/request-payment-confirmation',
  requestPublicPaymentConfirmation
);
