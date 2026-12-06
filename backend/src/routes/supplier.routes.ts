import { Router } from 'express';
import {
  createSupplier,
  deleteSupplier,
  getSupplierById,
  getSuppliers,
  updateSupplier,
} from '../controllers/supplier.controller.js';

export const supplierRoutes = Router();

supplierRoutes.get('/', getSuppliers);
supplierRoutes.get('/:id', getSupplierById);
supplierRoutes.post('/', createSupplier);
supplierRoutes.put('/:id', updateSupplier);
supplierRoutes.patch('/:id', updateSupplier);
supplierRoutes.delete('/:id', deleteSupplier);
