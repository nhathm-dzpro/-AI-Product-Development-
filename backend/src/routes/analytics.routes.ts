import { Router } from 'express';
import { getAnalytics } from '../controllers/analytics.controller.js';

export const analyticsRoutes = Router();

analyticsRoutes.get('/', getAnalytics);
