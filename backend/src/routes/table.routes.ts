import { Router } from 'express';
import {
  createTable,
  deleteTable,
  getTableById,
  getTables,
  resetTableQr,
  updateTable,
} from '../controllers/table.controller.js';
import { requireRole } from '../middlewares/auth.middleware.js';

export const tableRoutes = Router();

// Staff & Admin can view tables
tableRoutes.get('/', getTables);
tableRoutes.get('/:id', getTableById);

// Admin-only management operations
tableRoutes.post('/', requireRole(['ADMIN']), createTable);
tableRoutes.post('/:id/reset-qr', requireRole(['ADMIN']), resetTableQr);
tableRoutes.patch('/:id', requireRole(['ADMIN']), updateTable);
tableRoutes.delete('/:id', requireRole(['ADMIN']), deleteTable);
