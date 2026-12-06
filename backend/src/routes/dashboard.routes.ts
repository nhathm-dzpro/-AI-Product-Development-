import { Router } from 'express';
import { getDashboardSummary } from '../controllers/dashboard.controller.js';

export const dashboardRoutes = Router();

dashboardRoutes.get('/', getDashboardSummary);
