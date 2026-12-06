import { Router } from 'express';
import { createRecipe, deleteRecipe, getRecipes } from '../controllers/recipe.controller.js';

export const recipeRoutes = Router();

recipeRoutes.get('/', getRecipes);
recipeRoutes.post('/', createRecipe);
recipeRoutes.delete('/:id', deleteRecipe);
