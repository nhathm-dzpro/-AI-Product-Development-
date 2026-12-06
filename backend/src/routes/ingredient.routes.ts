import { Router } from 'express';
import {
  createIngredient,
  deleteIngredient,
  getIngredientById,
  getIngredients,
  updateIngredient,
} from '../controllers/ingredient.controller.js';

export const ingredientRoutes = Router();

ingredientRoutes.get('/', getIngredients);
ingredientRoutes.get('/:id', getIngredientById);
ingredientRoutes.post('/', createIngredient);
ingredientRoutes.put('/:id', updateIngredient);
ingredientRoutes.patch('/:id', updateIngredient);
ingredientRoutes.delete('/:id', deleteIngredient);
