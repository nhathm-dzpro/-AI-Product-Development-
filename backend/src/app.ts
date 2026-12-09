import cors from 'cors';
import express from 'express';
import { aiRoutes } from './ai/ai.routes.js';
import { authMiddleware, requireRole } from './middlewares/auth.middleware.js';
import { errorMiddleware } from './middlewares/error.middleware.js';
import { notFoundMiddleware } from './middlewares/not-found.middleware.js';
import { analyticsRoutes } from './routes/analytics.routes.js';
import { authRoutes } from './routes/auth.routes.js';
import { bankAccountRoutes } from './routes/bank-account.routes.js';
import { categoryRoutes } from './routes/category.routes.js';
import { dashboardRoutes } from './routes/dashboard.routes.js';
import { expenseRoutes } from './routes/expense.routes.js';
import { healthRoutes } from './routes/health.routes.js';
import { ingredientRoutes } from './routes/ingredient.routes.js';
import { inventoryRoutes } from './routes/inventory.routes.js';
import { invoiceRoutes } from './routes/invoice.routes.js';
import { orderRoutes } from './routes/order.routes.js';
import { paymentRoutes } from './routes/payment.routes.js';
import { productRoutes } from './routes/product.routes.js';
import { publicRoutes } from './routes/public.routes.js';
import { recipeRoutes } from './routes/recipe.routes.js';
import { tableRoutes } from './routes/table.routes.js';
import { supplierRoutes } from './routes/supplier.routes.js';
import { userRoutes } from './routes/user.routes.js';

export function createApp(): express.Express {
  const app = express();

  app.use(
    cors({
      origin: true,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );
  app.use(express.json({ limit: '1mb' }));

  // Public endpoints
  app.use('/api/health', healthRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/public', publicRoutes);
  app.use('/api/payments', paymentRoutes);

  // Orders, Invoices, Products, Tables & BankAccounts (per-route RBAC inside router)
  app.use('/api/orders', authMiddleware, requireRole(['ADMIN', 'STAFF']), orderRoutes);
  app.use('/api/invoices', authMiddleware, requireRole(['ADMIN', 'STAFF']), invoiceRoutes);
  app.use('/api/products', authMiddleware, requireRole(['ADMIN', 'STAFF']), productRoutes);
  app.use('/api/tables', authMiddleware, requireRole(['ADMIN', 'STAFF']), tableRoutes);
  app.use('/api/bank-accounts', authMiddleware, bankAccountRoutes);

  // Admin-only endpoints: locked down strictly to ADMIN
  app.use('/api/categories', authMiddleware, requireRole(['ADMIN']), categoryRoutes);
  app.use('/api/dashboard', authMiddleware, requireRole(['ADMIN']), dashboardRoutes);
  app.use('/api/users', authMiddleware, requireRole(['ADMIN']), userRoutes);
  app.use('/api/analytics', authMiddleware, requireRole(['ADMIN']), analyticsRoutes);
  app.use('/api/expenses', authMiddleware, requireRole(['ADMIN']), expenseRoutes);
  app.use('/api/inventory', authMiddleware, requireRole(['ADMIN']), inventoryRoutes);
  app.use('/api/recipes', authMiddleware, requireRole(['ADMIN']), recipeRoutes);
  app.use('/api/ai', authMiddleware, requireRole(['ADMIN']), aiRoutes);
  app.use('/api/ingredients', authMiddleware, requireRole(['ADMIN']), ingredientRoutes);
  app.use('/api/suppliers', authMiddleware, requireRole(['ADMIN']), supplierRoutes);

  app.use(notFoundMiddleware);
  app.use(errorMiddleware);

  return app;
}
