import type { InvoicePaymentMethod } from '@prisma/client';
import type { Response } from 'express';
import type { AuthedRequest } from '../middlewares/auth.middleware.js';
import { invoiceService } from '../services/invoice.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ok } from '../utils/response.js';

interface CreateInvoiceBody {
  branchCode?: string;
  method?: InvoicePaymentMethod;
  paymentMethod?: InvoicePaymentMethod;
  amountPaid?: number;
  discountAmount?: number;
  serviceFee?: number;
  vatAmount?: number;
  customerName?: string | null;
  customerPhone?: string | null;
  transactionRef?: string | null;
  note?: string | null;
}

export const createInvoiceFromOrder = asyncHandler(async (req: AuthedRequest, res: Response) => {
  const { orderId } = req.params as { orderId: string };
  const body = (req.body ?? {}) as CreateInvoiceBody;

  const invoice = await invoiceService.createFromOrder({
    orderId,
    actorUserId: req.user?.id,
    actorEmail: req.user?.email,
    branchCode: body.branchCode,
    method: body.method ?? body.paymentMethod,
    amountPaid: body.amountPaid,
    discountAmount: body.discountAmount,
    serviceFee: body.serviceFee,
    vatAmount: body.vatAmount,
    customerName: body.customerName,
    customerPhone: body.customerPhone,
    transactionRef: body.transactionRef,
    note: body.note,
  });

  res.status(201).json(ok(invoice));
});

export const getInvoiceById = asyncHandler(async (req: AuthedRequest, res: Response) => {
  const { id } = req.params as { id: string };
  const invoice = await invoiceService.getInvoiceById(id);
  res.json(ok(invoice));
});

export const getInvoiceByOrderId = asyncHandler(async (req: AuthedRequest, res: Response) => {
  const { orderId } = req.params as { orderId: string };
  const invoice = await invoiceService.getInvoiceByOrderId(orderId);
  res.json(ok(invoice));
});
