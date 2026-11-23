
import { Router } from 'express';

import {
  createCommentController,
  updateCommentController,
  deleteCommentController,
  getProductCommentsController,
} from '../controllers/review.controller';

import { authenticate } from '../middlewares/auth.middleware';
import { validateMW } from '../middlewares/validate.middleware';

import { commentSchema } from '../validators/review.validator';

const router = Router();

// Get approved comments
router.get(
  '/:productId/comments',
  getProductCommentsController,
);

// Create comment
router.post(
  '/:productId/comments',
  authenticate,
  validateMW(commentSchema),
  createCommentController,
);

// Update own comment
router.patch(
  '/:productId/comments',
  authenticate,
  validateMW(commentSchema),
  updateCommentController,
);

// Delete own comment
router.delete(
  '/:productId/comments',
  authenticate,
  deleteCommentController,
);

export default router;
