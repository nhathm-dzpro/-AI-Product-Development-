import { Router } from 'express';
import { createUser, getUsers } from '../controllers/user.controller.js';

export const userRoutes = Router();

userRoutes.get('/', getUsers);
userRoutes.post('/', createUser);
