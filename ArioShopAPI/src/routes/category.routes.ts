import { Router } from 'express';

import {
  getCategoryTreeController,
  getCategoryByIdController,
  getCategoryProductsController,
  createCategoryController,
  updateCategoryController,
  deactivateCategoryController,
  activateCategoryController,
  deleteCategoryController,
} from '../controllers/category.controller';

import {authenticate } from '../middlewares/auth.middleware';
import { authorize } from '../middlewares/authorize.middleware';
import { validateMW } from '../middlewares/validate.middleware';

import {
  createCategorySchema,
  updateCategorySchema,
  categoryProductsQuerySchema,
} from '../validators/category.validator';

import { UserRole } from '../generated/prisma/enums';


const router = Router();

// Public routes

router.get('/', getCategoryTreeController);

router.get(
  '/:categoryId/products',
  validateMW(categoryProductsQuerySchema, 'query'),
  getCategoryProductsController,
);

router.get('/:categoryId', getCategoryByIdController);

// Admin routes

router.post(
  '/',
  authenticate,
  authorize(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  validateMW(createCategorySchema),
  createCategoryController,
);

router.patch(
  '/:categoryId',
  authenticate,
  authorize(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  validateMW(updateCategorySchema),
  updateCategoryController,
);

router.patch(
  '/:categoryId/deactivate',
  authenticate,
  authorize(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  deactivateCategoryController,
);

router.patch(
  '/:categoryId/activate',
  authenticate,
  authorize(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  activateCategoryController,
);

router.delete(
  '/:categoryId',
  authenticate,
  authorize(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  deleteCategoryController,
);

export default router;