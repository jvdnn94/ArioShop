import type { Request, Response, NextFunction } from "express";

import {
  createComment,
  updateComment,
  deleteComment,
  getProductComments,
  createRating,
  updateRating,
  deleteRating,
  getProductRatingSummary,
  ReviewServiceError,
  getAllComments,
  approveComment,
  deleteCommentByAdmin,
} from "../services/review.service";

import type { CommentInput, RatingInput,AdminCommentsQuery } from "../validators/review.validator";

// Handle service errors
function handleError(error: unknown, res: Response, next: NextFunction): void {
  if (error instanceof ReviewServiceError) {
    res.status(error.statusCode).json({
      message: error.message,
    });
    return;
  }

  next(error);
}

// Get product ID
function getRouteId(
  req: Request,
  paramName: 'productId' | 'commentId' = 'productId',
): string | undefined {
  const id = req.params[paramName];

  return Array.isArray(id) ? id[0] : id;
}

// ==========================================
// COMMENTS
// ==========================================

export async function createCommentController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const productId = getRouteId(req);
    const userId = req.user?.id;

    if (!productId || !userId) {
      res.status(400).json({ message: "Invalid request" });
      return;
    }

    const comment = await createComment(
      userId,
      productId,
      req.body as CommentInput,
    );

    res.status(201).json({
      message: "Comment submitted and awaiting approval",
      comment,
    });
  } catch (error: unknown) {
    handleError(error, res, next);
  }
}

export async function updateCommentController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const productId = getRouteId(req);
    const userId = req.user?.id;

    if (!productId || !userId) {
      res.status(400).json({ message: "Invalid request" });
      return;
    }

    const comment = await updateComment(
      userId,
      productId,
      req.body as CommentInput,
    );

    res.status(200).json({
      message: "Comment updated and awaiting reapproval",
      comment,
    });
  } catch (error: unknown) {
    handleError(error, res, next);
  }
}

export async function deleteCommentController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const productId = getRouteId(req);
    const userId = req.user?.id;

    if (!productId || !userId) {
      res.status(400).json({ message: "Invalid request" });
      return;
    }

    await deleteComment(userId, productId);

    res.status(200).json({
      message: "Comment deleted successfully",
    });
  } catch (error: unknown) {
    handleError(error, res, next);
  }
}

export async function getProductCommentsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const productId = getRouteId(req);

    if (!productId) {
      res.status(400).json({ message: "Invalid product ID" });
      return;
    }

    const comments = await getProductComments(productId);

    res.status(200).json({
      message: "Comments retrieved successfully",
      comments,
    });
  } catch (error: unknown) {
    handleError(error, res, next);
  }
}

// ==========================================
// RATINGS
// ==========================================

export async function createRatingController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const productId = getRouteId(req);
    const userId = req.user?.id;

    if (!productId || !userId) {
      res.status(400).json({ message: "Invalid request" });
      return;
    }

    const rating = await createRating(
      userId,
      productId,
      req.body as RatingInput,
    );

    res.status(201).json({
      message: "Rating submitted successfully",
      rating,
    });
  } catch (error: unknown) {
    handleError(error, res, next);
  }
}

export async function updateRatingController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const productId = getRouteId(req);
    const userId = req.user?.id;

    if (!productId || !userId) {
      res.status(400).json({ message: "Invalid request" });
      return;
    }

    const rating = await updateRating(
      userId,
      productId,
      req.body as RatingInput,
    );

    res.status(200).json({
      message: "Rating updated successfully",
      rating,
    });
  } catch (error: unknown) {
    handleError(error, res, next);
  }
}

export async function deleteRatingController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const productId = getRouteId(req);
    const userId = req.user?.id;

    if (!productId || !userId) {
      res.status(400).json({ message: "Invalid request" });
      return;
    }

    await deleteRating(userId, productId);

    res.status(200).json({
      message: "Rating deleted successfully",
    });
  } catch (error: unknown) {
    handleError(error, res, next);
  }
}

export async function getProductRatingSummaryController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const productId = getRouteId(req);

    if (!productId) {
      res.status(400).json({ message: "Invalid product ID" });
      return;
    }

    const summary = await getProductRatingSummary(productId);

    res.status(200).json({
      message: "Rating summary retrieved successfully",
      ...summary,
    });
  } catch (error: unknown) {
    handleError(error, res, next);
  }
}

export async function getAllCommentsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = res.locals.validatedQuery as AdminCommentsQuery;

    const result = await getAllComments(
      query.page,
      query.limit,
      query.status,
    );

    res.status(200).json(result);
  } catch (error: unknown) {
    handleError(error, res, next);
  }
}

export async function approveCommentController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const commentId = getRouteId(req, 'commentId');

    if (!commentId) {
      res.status(400).json({ message: 'Invalid comment ID' });
      return;
    }

    const comment = await approveComment(commentId);

    res.status(200).json({
      message: 'Comment approved successfully',
      comment,
    });
  } catch (error: unknown) {
    handleError(error, res, next);
  }
}

export async function deleteCommentByAdminController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const commentId = getRouteId(req, 'commentId');

    if (!commentId) {
      res.status(400).json({ message: 'Invalid comment ID' });
      return;
    }

    await deleteCommentByAdmin(commentId);

    res.status(200).json({
      message: 'Comment deleted successfully',
    });
  } catch (error: unknown) {
    handleError(error, res, next);
  }
}
