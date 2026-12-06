import { Router } from 'express';
import {
  adjustStock,
  getInventory,
  getTransactions,
  stockIntake,
} from '../controllers/inventory.controller.js';

export const inventoryRoutes = Router();

inventoryRoutes.get('/', getInventory);
inventoryRoutes.get('/transactions', getTransactions);
inventoryRoutes.post('/import', stockIntake);
inventoryRoutes.post('/adjust', adjustStock);
