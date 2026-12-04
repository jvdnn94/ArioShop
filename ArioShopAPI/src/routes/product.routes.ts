
import { Router } from 'express';

import {
  createProductController,
  updateProductController,
  deactivateProductController,
  activateProductController,
  getProductsController,
  getProductBySlugController,
} from '../controllers/product.controller';

import { authenticate } from '../middlewares/auth.middleware';
import { authorize } from '../middlewares/authorize.middleware';
import { validateMW } from '../middlewares/validate.middleware';

import {
  createProductSchema,
  getProductsQuerySchema,
  updateProductSchema,
} from '../validators/product.validator';

import { UserRole } from '../generated/prisma/client';

const router = Router();

// Create product
router.post(
  '/',
  authenticate,
  authorize(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  validateMW(createProductSchema),
  createProductController,
);

// Update product
router.patch(
  '/:productId',
  authenticate,
  authorize(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  validateMW(updateProductSchema),
  updateProductController,
);

// Deactivate product
router.patch(
  '/:productId/deactivate',
  authenticate,
  authorize(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  deactivateProductController,
);

// Activate product
router.patch(
  '/:productId/activate',
  authenticate,
  authorize(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  activateProductController,
);

router.get(
  "/",
  validateMW(getProductsQuerySchema, "query"),
  getProductsController,
);
router.get('/:slug', getProductBySlugController);

export default router;
