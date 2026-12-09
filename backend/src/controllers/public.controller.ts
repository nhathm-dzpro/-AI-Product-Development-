import type { Request, Response } from 'express';
import { prisma } from '../config/database.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ok } from '../utils/response.js';

export const getPublicMenu = asyncHandler(async (req: Request, res: Response) => {
  const tokenParam = (
    (req.query.token ?? req.query.qrToken ?? req.query.tableToken) as string | undefined
  )?.trim();
  const tableParam = (
    (req.query.table ?? req.query.tableNumber) as string | undefined
  )?.trim();

  if (!tokenParam) {
    res.status(400).json({ success: false, message: 'QR token is required' });
    return;
  }

  // 1. Verify table with qrToken
  const table = await prisma.table.findUnique({
    where: { qrToken: tokenParam },
  });

  if (!table) {
    res.status(404).json({ success: false, message: 'Invalid QR token or table not found' });
    return;
  }

  // Optional table number verification if query param provided
  if (tableParam) {
    const isMatch =
      table.tableNumber.toLowerCase() === tableParam.toLowerCase() ||
      table.id === tableParam ||
      table.tableNumber.toLowerCase() === `bàn ${tableParam}`.toLowerCase();
    if (!isMatch) {
      res.status(400).json({ success: false, message: 'Table does not match the provided QR token' });
      return;
    }
  }

  // 2. Fetch dishes with recipes to check ingredient stock
  const allProducts = await prisma.product.findMany({
    where: { status: 'AVAILABLE' },
    include: {
      category: {
        select: { id: true, name: true },
      },
      recipes: {
        include: {
          ingredient: {
            select: { id: true, name: true, stockQuantity: true },
          },
        },
      },
    },
    orderBy: { name: 'asc' },
  });

  // Filter only dishes that have sufficient ingredients in stock
  const availableProducts = allProducts.filter((product) => {
    if (!product.recipes || product.recipes.length === 0) return true;
    return product.recipes.every((recipe) => {
      const stock = Number(recipe.ingredient.stockQuantity);
      const required = Number(recipe.quantity);
      return stock >= required;
    });
  });

  // Strict Blacklist per qr-guest-ordering skill:
  // Strip cost, margin, recipes, ingredients, and supplier references.
  const menu = availableProducts.map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    sellingPrice: p.sellingPrice,
    imageUrl: p.imageUrl,
    categoryId: p.categoryId,
    categoryName: p.category?.name,
    category: p.category,
  }));

  res.json(
    ok({
      table: {
        id: table.id,
        tableNumber: table.tableNumber,
        status: table.status,
      },
      menu,
      products: menu,
    })
  );
});

export const submitPublicOrder = asyncHandler(async (req: Request, res: Response) => {
  const token = (
    req.body.token ??
    req.body.qrToken ??
    req.body.tableToken ??
    req.query.token ??
    req.query.qrToken
  )?.trim?.();

  const tableParam = (
    req.body.table ??
    req.body.tableId ??
    req.body.tableNumber ??
    req.query.table
  )?.trim?.();

  if (!token) {
    res.status(400).json({ success: false, message: 'QR token is required' });
    return;
  }

  // 1. Verify table with qrToken
  const table = await prisma.table.findUnique({
    where: { qrToken: token },
  });

  if (!table) {
    res.status(400).json({ success: false, message: 'Invalid table or QR token' });
    return;
  }

  if (tableParam) {
    const isMatch =
      table.tableNumber.toLowerCase() === tableParam.toLowerCase() ||
      table.id === tableParam ||
      table.tableNumber.toLowerCase() === `bàn ${tableParam}`.toLowerCase();
    if (!isMatch) {
      res.status(400).json({ success: false, message: 'Table does not match the provided QR token' });
      return;
    }
  }

  // 2. Validate items
  const items = req.body.items as Array<{ productId: string; quantity: number; note?: string }>;
  if (!Array.isArray(items) || items.length === 0) {
    res.status(400).json({ success: false, message: 'Items list cannot be empty' });
    return;
  }

  for (const item of items) {
    if (!item.productId || typeof item.quantity !== 'number' || item.quantity <= 0 || !Number.isInteger(item.quantity)) {
      res.status(400).json({ success: false, message: 'Each item must have a valid productId and positive integer quantity' });
      return;
    }
  }

  // 3. Query all requested products
  const productIds = Array.from(new Set(items.map((i) => i.productId)));
  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
    include: {
      recipes: {
        include: {
          ingredient: true,
        },
      },
    },
  });

  if (products.length !== productIds.length) {
    res.status(400).json({ success: false, message: 'One or more products not found' });
    return;
  }

  for (const prod of products) {
    if (prod.status !== 'AVAILABLE') {
      res.status(400).json({ success: false, message: `Dish "${prod.name}" is currently unavailable` });
      return;
    }
  }

  // 4. Calculate total amount & prepare items
  let totalAmount = 0;
  const orderItemsData = items.map((item) => {
    const prod = products.find((p) => p.id === item.productId)!;
    const unitPrice = Number(prod.sellingPrice);
    const subtotal = unitPrice * item.quantity;
    const cleanedNote = typeof item.note === 'string' && item.note.trim() ? item.note.trim() : null;
    totalAmount += subtotal;
    return {
      productId: item.productId,
      quantity: item.quantity,
      unitPrice: prod.sellingPrice,
      subtotal,
      note: cleanedNote,
    };
  });

  const discount = 0;
  const finalAmount = totalAmount - discount;
  const paymentMethod = req.body.paymentMethod ?? 'CASH';

  // 5. Execute creation and table occupancy transition in transaction
  const [createdOrder] = await prisma.$transaction([
    prisma.order.create({
      data: {
        userId: null,
        tableId: table.id,
        totalAmount,
        discount,
        finalAmount,
        status: 'PENDING',
        paymentMethod,
        items: {
          create: orderItemsData,
        },
      },
      include: {
        items: {
          include: {
            product: {
              select: { id: true, name: true, sellingPrice: true, imageUrl: true },
            },
          },
        },
        table: true,
      },
    }),
    prisma.table.update({
      where: { id: table.id },
      data: { status: 'OCCUPIED' },
    }),
  ]);

  res.status(201).json(ok(createdOrder));
});

/**
 * Guest clicks "Tôi đã chuyển khoản — Gửi nhân viên duyệt" on QR Web screen.
 * Strictly marks paymentStatus = AWAITING_CONFIRMATION; NEVER auto-closes table or sets Order.status = PAID.
 */
export const requestPublicPaymentConfirmation = asyncHandler(async (req: Request, res: Response) => {
  const { orderId } = req.params as { orderId: string };
  const token = (
    req.body?.token ??
    req.body?.qrToken ??
    req.body?.tableToken ??
    req.query.token ??
    req.query.qrToken
  )?.trim?.();

  if (!orderId || !token) {
    res.status(400).json({ success: false, message: 'Thiếu mã đơn hàng hoặc mã QR bàn' });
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

  if (!order.table?.qrToken || order.table.qrToken !== token) {
    res.status(403).json({ success: false, message: 'Mã QR bàn không hợp lệ cho đơn hàng này' });
    return;
  }

  if (order.status === 'CANCELLED') {
    res.status(400).json({ success: false, message: 'Đơn hàng đã bị hủy' });
    return;
  }

  if (order.status === 'PAID') {
    res.json(
      ok({
        orderId: order.id,
        orderStatus: order.status,
        paymentStatus: order.paymentStatus,
        paymentRequestedAt: order.paymentRequestedAt,
        message: 'Đơn hàng này đã được nhân viên xác nhận thanh toán.',
      })
    );
    return;
  }

  const updated = await prisma.order.update({
    where: { id: order.id },
    data: {
      paymentMethod: 'TRANSFER',
      paymentStatus: 'AWAITING_CONFIRMATION',
      paymentRequestedAt: new Date(),
    },
    select: {
      id: true,
      status: true,
      paymentMethod: true,
      paymentStatus: true,
      paymentRequestedAt: true,
    },
  });

  res.json(
    ok({
      orderId: updated.id,
      orderStatus: updated.status,
      paymentMethod: updated.paymentMethod,
      paymentStatus: updated.paymentStatus,
      paymentRequestedAt: updated.paymentRequestedAt,
      message: 'Đã gửi yêu cầu xác nhận. Vui lòng đợi nhân viên kiểm tra giao dịch!',
    })
  );
});
