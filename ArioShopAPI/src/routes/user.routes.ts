
import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware';
import { validateMW } from '../middlewares/validate.middleware';

import { getMe, updateMe } from '../controllers/user.controller';
import {
  getAddresses,
  createAddress,
  updateAddress,
  deleteAddress,
} from '../controllers/address.controller';

import { updateUserProfileSchema } from '../validators/user.validator';
import {
  createAddressSchema,
  updateAddressSchema,
} from '../validators/address.validator';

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

export default router;
