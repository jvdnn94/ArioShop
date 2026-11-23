
import { prisma } from '../lib/prisma';
import type {
  CommentInput,
  RatingInput,
} from '../validators/review.validator';

export class ReviewServiceError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = 'ReviewServiceError';
    this.statusCode = statusCode;
  }
}

// Check product availability
async function ensureProductExists(productId: string) {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: {
      id: true,
      isActive: true,
    },
  });

  if (!product || !product.isActive) {
    throw new ReviewServiceError('Product not found', 404);
  }

  return product;
}

// Handle duplicate records
function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'P2002'
  );
}

// ==========================================
// COMMENTS
// ==========================================

// Create comment
export async function createComment(
  userId: string,
  productId: string,
  data: CommentInput,
) {
  await ensureProductExists(productId);

  try {
    return await prisma.comment.create({
      data: {
        content: data.content,
        userId,
        productId,
      },
    });
  } catch (error: unknown) {
    if (isUniqueConstraintError(error)) {
      throw new ReviewServiceError(
        'You have already commented on this product',
        409,
      );
    }

    throw error;
  }
}

// Update own comment
export async function updateComment(
  userId: string,
  productId: string,
  data: CommentInput,
) {
  const comment = await prisma.comment.findUnique({
    where: {
      userId_productId: {
        userId,
        productId,
      },
    },
    select: {
      id: true,
    },
  });

  if (!comment) {
    throw new ReviewServiceError('Comment not found', 404);
  }

  return prisma.comment.update({
    where: { id: comment.id },
    data: {
      content: data.content,
      isApproved: false,
    },
  });
}

// Delete own comment
export async function deleteComment(
  userId: string,
  productId: string,
) {
  const comment = await prisma.comment.findUnique({
    where: {
      userId_productId: {
        userId,
        productId,
      },
    },
    select: {
      id: true,
    },
  });

  if (!comment) {
    throw new ReviewServiceError('Comment not found', 404);
  }

  await prisma.comment.delete({
    where: { id: comment.id },
  });
}

// Get approved comments
export async function getProductComments(productId: string) {
  await ensureProductExists(productId);

  return prisma.comment.findMany({
    where: {
      productId,
      isApproved: true,
    },
    select: {
      id: true,
      content: true,
      createdAt: true,
      updatedAt: true,
      user: {
        select: {
          firstName: true,
          lastName: true,
        },
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
  });
}

// ==========================================
// RATINGS
// ==========================================

// Create rating
export async function createRating(
  userId: string,
  productId: string,
  data: RatingInput,
) {
  await ensureProductExists(productId);

  try {
    return await prisma.rating.create({
      data: {
        value: data.value,
        userId,
        productId,
      },
    });
  } catch (error: unknown) {
    if (isUniqueConstraintError(error)) {
      throw new ReviewServiceError(
        'You have already rated this product',
        409,
      );
    }

    throw error;
  }
}

// Update own rating
export async function updateRating(
  userId: string,
  productId: string,
  data: RatingInput,
) {
  const rating = await prisma.rating.findUnique({
    where: {
      userId_productId: {
        userId,
        productId,
      },
    },
    select: {
      id: true,
    },
  });

  if (!rating) {
    throw new ReviewServiceError('Rating not found', 404);
  }

  return prisma.rating.update({
    where: { id: rating.id },
    data: {
      value: data.value,
    },
  });
}

// Delete own rating
export async function deleteRating(
  userId: string,
  productId: string,
) {
  const rating = await prisma.rating.findUnique({
    where: {
      userId_productId: {
        userId,
        productId,
      },
    },
    select: {
      id: true,
    },
  });

  if (!rating) {
    throw new ReviewServiceError('Rating not found', 404);
  }

  await prisma.rating.delete({
    where: { id: rating.id },
  });
}

// Get rating summary
export async function getProductRatingSummary(productId: string) {
  await ensureProductExists(productId);

  const result = await prisma.rating.aggregate({
    where: { productId },
    _avg: {
      value: true,
    },
    _count: {
      _all: true,
    },
  });

  return {
    average: result._avg.value
      ? Number(result._avg.value.toFixed(2))
      : 0,
    count: result._count._all,
  };
}

// ADMIN COMMENT MANAGEMENT

export async function getAllComments(
  page: number,
  limit: number,
  status: 'all' | 'pending' | 'approved',
) {
  const where =
    status === 'all'
      ? {}
      : { isApproved: status === 'approved' };

  const [comments, total] = await prisma.$transaction([
    prisma.comment.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        content: true,
        isApproved: true,
        createdAt: true,
        updatedAt: true,
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        product: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
      },
    }),
    prisma.comment.count({ where }),
  ]);

  return {
    comments,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function approveComment(commentId: string) {
  const comment = await prisma.comment.findUnique({
    where: { id: commentId },
    select: { id: true, isApproved: true },
  });

  if (!comment) {
    throw new ReviewServiceError('Comment not found', 404);
  }

  if (comment.isApproved) {
    throw new ReviewServiceError(
      'Comment is already approved',
      409,
    );
  }

  return prisma.comment.update({
    where: { id: commentId },
    data: { isApproved: true },
  });
}

export async function deleteCommentByAdmin(commentId: string) {
  const comment = await prisma.comment.findUnique({
    where: { id: commentId },
    select: { id: true },
  });

  if (!comment) {
    throw new ReviewServiceError('Comment not found', 404);
  }

  await prisma.comment.delete({
    where: { id: commentId },
  });
}