
import { prisma } from "../lib/prisma";

export class WishlistServiceError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "WishlistServiceError";
    this.statusCode = statusCode;
  }
}

// Add product to wishlist
export async function addWishlistItem(
  userId: string,
  productId: string,
) {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true },
  });

  if (!product) {
    throw new WishlistServiceError("Product not found", 404);
  }

  // Idempotent: adding an existing item does not create a duplicate.
  return prisma.wishlistItem.upsert({
    where: {
      userId_productId: {
        userId,
        productId,
      },
    },
    update: {},
    create: {
      userId,
      productId,
    },
  });
}

// Remove product from wishlist
export async function removeWishlistItem(
  userId: string,
  productId: string,
) {
  const result = await prisma.wishlistItem.deleteMany({
    where: {
      userId,
      productId,
    },
  });

  return {
    removed: result.count > 0,
  };
}

// Get user's wishlist
export async function getWishlist(userId: string) {
  const wishlistItems = await prisma.wishlistItem.findMany({
    where: { userId },
    orderBy: {
      createdAt: "desc",
    },
    include: {
      product: {
        include: {
          category: true,
          images: true,
          variants: {
            where: {
              isActive: true,
            },
            orderBy: [
              { sortOrder: "asc" },
              { createdAt: "asc" },
            ],
            select: {
              id: true,
              colorName: true,
              colorHex: true,
              stockQuantity: true,
              reservedQuantity: true,
              sortOrder: true,
              isActive: true,
            },
          },
        },
      },
    },
  });

  return wishlistItems.map((item) => {
    const variants = item.product.variants.map((variant) => {
      const availableStock =
        variant.stockQuantity - variant.reservedQuantity;

      return {
        ...variant,
        availableStock,
        inStock: availableStock > 0,
      };
    });

    const totalAvailableStock = variants.reduce(
      (total, variant) => total + variant.availableStock,
      0,
    );

    return {
      id: item.id,
      createdAt: item.createdAt,
      product: {
        ...item.product,
        variants,
        stockQuantity: totalAvailableStock,
        inStock: totalAvailableStock > 0,
        defaultVariantId: variants[0]?.id ?? null,
      },
    };
  });
}

// Check whether a product exists in user's wishlist
export async function isProductInWishlist(
  userId: string,
  productId: string,
) {
  const item = await prisma.wishlistItem.findUnique({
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

  return {
    isInWishlist: Boolean(item),
  };
}
