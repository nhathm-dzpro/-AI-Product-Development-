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

// Staff & Admin can update table status (rename restricted to ADMIN inside controller)
tableRoutes.patch('/:id', requireRole(['ADMIN', 'STAFF']), updateTable);

// Admin-only management operations
tableRoutes.post('/', requireRole(['ADMIN']), createTable);
tableRoutes.post('/:id/reset-qr', requireRole(['ADMIN']), resetTableQr);
tableRoutes.delete('/:id', requireRole(['ADMIN']), deleteTable);
