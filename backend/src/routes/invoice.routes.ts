import { Router } from 'express';
import {
  createInvoiceFromOrder,
  getInvoiceById,
  getInvoiceByOrderId,
} from '../controllers/invoice.controller.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  createInvoiceFromOrderSchema,
  invoiceByOrderParamSchema,
  invoiceIdParamSchema,
} from '../validators/invoice.validator.js';

export const invoiceRoutes = Router();

invoiceRoutes.post(
  '/from-order/:orderId',
  validate(createInvoiceFromOrderSchema),
  createInvoiceFromOrder
);
invoiceRoutes.get(
  '/by-order/:orderId',
  validate(invoiceByOrderParamSchema),
  getInvoiceByOrderId
);
invoiceRoutes.get('/:id', validate(invoiceIdParamSchema), getInvoiceById);
