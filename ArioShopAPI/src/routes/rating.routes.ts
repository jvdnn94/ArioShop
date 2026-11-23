
import { Router } from 'express';

import {
  createRatingController,
  updateRatingController,
  deleteRatingController,
  getProductRatingSummaryController,
} from '../controllers/review.controller';

import { authenticate } from '../middlewares/auth.middleware';
import { validateMW } from '../middlewares/validate.middleware';

import { ratingSchema } from '../validators/review.validator';

const router = Router();

// Get rating summary
router.get(
  '/:productId/ratings',
  getProductRatingSummaryController,
);

// Create rating
router.post(
  '/:productId/ratings',
  authenticate,
  validateMW(ratingSchema),
  createRatingController,
);

// Update own rating
router.patch(
  '/:productId/ratings',
  authenticate,
  validateMW(ratingSchema),
  updateRatingController,
);

// Delete own rating
router.delete(
  '/:productId/ratings',
  authenticate,
  deleteRatingController,
);

export default router;
