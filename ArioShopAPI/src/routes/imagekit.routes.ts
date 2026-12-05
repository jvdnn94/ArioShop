
import { Router } from 'express';
import rateLimit from 'express-rate-limit';

import { getImageKitAuthController } from '../controllers/imagekit/imagekit.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { authorize } from '../middlewares/authorize.middleware';
import { UserRole } from '../generated/prisma/client';

const router = Router();

const imageUploadAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    message: 'Too many image upload authentication requests. Please try again later.',
  },
});

router.get(
  '/auth',
  imageUploadAuthLimiter,
  authenticate,
  authorize(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  getImageKitAuthController,
);

export default router;
