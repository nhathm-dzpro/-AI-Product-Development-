import { Router } from 'express';
import {
  createProduct,
  deleteProduct,
  getProductById,
  getProducts,
  updateProduct,
} from '../controllers/product.controller.js';
import { requireRole } from '../middlewares/auth.middleware.js';

export const productRoutes = Router();

// Staff & Admin can view products
productRoutes.get('/', getProducts);
productRoutes.get('/:id', getProductById);

// Only Admin can mutate products
productRoutes.post('/', requireRole(['ADMIN']), createProduct);
productRoutes.put('/:id', requireRole(['ADMIN']), updateProduct);
productRoutes.patch('/:id', requireRole(['ADMIN']), updateProduct);
productRoutes.delete('/:id', requireRole(['ADMIN']), deleteProduct);
