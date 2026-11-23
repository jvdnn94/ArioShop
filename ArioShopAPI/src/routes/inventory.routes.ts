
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

// Update product inventory
router.patch(
  '/:productId',
  authenticate,
  authorize(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  validateMW(inventoryMovementSchema),
  updateInventoryController,
);

// Get product inventory history
router.get(
  '/:productId/history',
  authenticate,
  authorize(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  validateMW(inventoryHistoryQuerySchema, 'query'),
  getInventoryHistoryController,
);

export default router;
