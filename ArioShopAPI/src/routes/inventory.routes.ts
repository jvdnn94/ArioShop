
import { Router } from 'express';

import {
  updateInventoryController,
  getInventoryHistoryController,
} from '../controllers/inventory.controller';

import { authenticate } from '../middlewares/auth.middleware';
import { authorize } from '../middlewares/authorize.middleware';
import { validateMW } from '../middlewares/validate.middleware';

import {
  inventoryMovementSchema,
  inventoryHistoryQuerySchema,
} from '../validators/inventory.validator';

import { UserRole } from '../generated/prisma/client';

const router = Router();

// Update variant inventory
router.patch(
  '/:variantId',
  authenticate,
  authorize(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  validateMW(inventoryMovementSchema),
  updateInventoryController,
);

// Get variant inventory history
router.get(
  '/:variantId/history',
  authenticate,
  authorize(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  validateMW(inventoryHistoryQuerySchema, 'query'),
  getInventoryHistoryController,
);

export default router;
