
import { InventoryMovementType, Prisma } from "../generated/prisma/client";
import { prisma } from "../lib/prisma";
import type {
  CreateProductInput,
  UpdateProductInput,
} from "../validators/product.validator";
import {
  ensureCategoryIsVisible,
  CategoryVisibilityError,
} from "../utils/category.utils";

export class ProductServiceError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "ProductServiceError";
    this.statusCode = statusCode;
  }
}

// Create product
export async function createProduct(
  data: CreateProductInput,
  createdById: string,
) {
  try {
    await ensureCategoryIsVisible(data.categoryId);

    return await prisma.$transaction(async (tx) => {
      // Check duplicate slug
      const existingProduct = await tx.product.findUnique({
        where: {
          slug: data.slug,
        },
        select: {
          id: true,
        },
      });

      if (existingProduct) {
        throw new ProductServiceError(
          "A product with this slug already exists",
          409,
        );
      }

      // Create product
      const product = await tx.product.create({
        data: {
          name: data.name,
          slug: data.slug,
          description: data.description,
          price: data.price,
          discountPercent: data.discountPercent,
          brand: data.brand,
          stockQuantity: data.stockQuantity,
          categoryId: data.categoryId,
          isActive: data.isActive,
        },
      });

      // Record initial stock movement
      if (data.stockQuantity > 0) {
        await tx.inventoryMovement.create({
          data: {
            productId: product.id,
            type: InventoryMovementType.RESTOCK,
            quantity: data.stockQuantity,
            stockBefore: 0,
            stockAfter: data.stockQuantity,
            description: "Initial product stock",
            createdById,
          },
        });
      }

      return product;
    });
  } catch (error: unknown) {
    if (error instanceof CategoryVisibilityError) {
      throw new ProductServiceError(error.message, error.statusCode);
    }

    if (error instanceof ProductServiceError) {
      throw error;
    }

    // Handle duplicate slug race condition
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new ProductServiceError(
        "A product with this slug already exists",
        409,
      );
    }

    throw error;
  }
}

// Update product
export async function updateProduct(
  productId: string,
  data: UpdateProductInput,
) {
  try {
    // Check whether product exists
    const existingProduct = await prisma.product.findUnique({
      where: {
        id: productId,
      },
      select: {
        id: true,
      },
    });

    if (!existingProduct) {
      throw new ProductServiceError("Product not found", 404);
    }

    // Validate category and its ancestors if categoryId is provided
    if (data.categoryId !== undefined) {
      await ensureCategoryIsVisible(data.categoryId);
    }

    // Check duplicate slug
    if (data.slug) {
      const existingSlug = await prisma.product.findUnique({
        where: {
          slug: data.slug,
        },
        select: {
          id: true,
        },
      });

      if (existingSlug && existingSlug.id !== productId) {
        throw new ProductServiceError(
          "A product with this slug already exists",
          409,
        );
      }
    }

    // Update product
    return await prisma.product.update({
      where: {
        id: productId,
      },
      data,
    });
  } catch (error: unknown) {
    if (error instanceof CategoryVisibilityError) {
      throw new ProductServiceError(error.message, error.statusCode);
    }

    if (error instanceof ProductServiceError) {
      throw error;
    }

    // Handle duplicate slug race condition
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new ProductServiceError(
        "A product with this slug already exists",
        409,
      );
    }

    // Handle product deletion between lookup and update
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      throw new ProductServiceError("Product not found", 404);
    }

    throw error;
  }
}

// Deactivate product
export async function deactivateProduct(productId: string) {
  const product = await prisma.product.findUnique({
    where: {
      id: productId,
    },
    select: {
      id: true,
      isActive: true,
    },
  });

  if (!product) {
    throw new ProductServiceError("Product not found", 404);
  }

  if (!product.isActive) {
    throw new ProductServiceError("Product is already inactive", 400);
  }

  return prisma.product.update({
    where: {
      id: productId,
    },
    data: {
      isActive: false,
    },
  });
}

// Activate product
export async function activateProduct(productId: string) {
  const product = await prisma.product.findUnique({
    where: {
      id: productId,
    },
  });

  if (!product) {
    throw new ProductServiceError("Product not found", 404);
  }

  if (product.isActive) {
    throw new ProductServiceError("Product is already active", 400);
  }

  return prisma.product.update({
    where: {
      id: productId,
    },
    data: {
      isActive: true,
    },
  });
}
