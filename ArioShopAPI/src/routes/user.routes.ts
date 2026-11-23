
import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware';
import { authorize } from '../middlewares/authorize.middleware';
import { validateMW } from '../middlewares/validate.middleware';

import { UserRole } from '../generated/prisma/client';

import { getMe, updateMe } from '../controllers/user.controller';
import {
  getAddresses,
  createAddress,
  updateAddress,
  deleteAddress,
} from '../controllers/address.controller';

import {
  getAllUsers,
  getUser,
  changeUserRole,
  changeUserStatus,
} from '../controllers/admin-user.controller';

import { updateUserProfileSchema } from '../validators/user.validator';
import {
  createAddressSchema,
  updateAddressSchema,
} from '../validators/address.validator';

import {
  getUsersQuerySchema,
  updateUserRoleSchema,
  updateUserStatusSchema,
} from '../validators/admin-user.validator';

const router = Router();

// User profile
router.get('/me', authenticate, getMe);

router.patch(
  '/me',
  authenticate,
  validateMW(updateUserProfileSchema),
  updateMe,
);

// User addresses
router.get('/me/addresses', authenticate, getAddresses);

router.post(
  '/me/addresses',
  authenticate,
  validateMW(createAddressSchema),
  createAddress,
);

router.patch(
  '/me/addresses/:id',
  authenticate,
  validateMW(updateAddressSchema),
  updateAddress,
);

router.delete('/me/addresses/:id', authenticate, deleteAddress);

// Admin user management
router.get(
  '/',
  authenticate,
  authorize(UserRole.SUPER_ADMIN),
  validateMW(getUsersQuerySchema, 'query'),
  getAllUsers,
);

router.get(
  '/:userId',
  authenticate,
  authorize(UserRole.SUPER_ADMIN),
  getUser,
);

router.patch(
  '/:userId/role',
  authenticate,
  authorize(UserRole.SUPER_ADMIN),
  validateMW(updateUserRoleSchema),
  changeUserRole,
);

router.patch(
  '/:userId/status',
  authenticate,
  authorize(UserRole.SUPER_ADMIN),
  validateMW(updateUserStatusSchema),
  changeUserStatus,
);

export default router;
