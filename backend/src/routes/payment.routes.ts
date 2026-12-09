import { Router } from 'express';
import { getVietQRForOrder } from '../controllers/payment.controller.js';

export const paymentRoutes = Router();

paymentRoutes.get('/vietqr/:orderId', getVietQRForOrder);
