import {
  InventoryMovementType,
} from '../generated/prisma/client';

import { prisma } from '../lib/prisma';

import type {
  InventoryMovementInput,
} from '../validators/inventory.validator';

const MAX_STOCK_VALUE = 2_147_483_647;

// Inventory service error
export class InventoryServiceError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = 'InventoryServiceError';
    this.statusCode = statusCode;
  }
}

// Manage product inventory
export async function updateInventory(
  productId: string,
  data: InventoryMovementInput,
  createdById: string,
) {
  return prisma.$transaction(async (tx) => {
    // Find product and read current stock
    const product = await tx.product.findUnique({
      where: {
        id: productId,
      },
      select: {
        id: true,
        stockQuantity: true,
      },
    });

    if (!product) {
      throw new InventoryServiceError(
        'Product not found',
        404,
      );
    }

    const stockBefore = product.stockQuantity;

    let stockAfter: number;
    let movementType: InventoryMovementType;

    // Determine stock changes based on movement type
    switch (data.type) {
      case 'RESTOCK': {
        stockAfter = stockBefore + data.quantity;
        movementType = InventoryMovementType.RESTOCK;
        break;
      }

      case 'DAMAGE': {
        if (data.quantity > stockBefore) {
          throw new InventoryServiceError(
            'Insufficient stock for this operation',
            400,
          );
        }

        stockAfter = stockBefore - data.quantity;
        movementType = InventoryMovementType.DAMAGE;
        break;
      }

      case 'ADJUSTMENT': {
        if (data.stockQuantity === stockBefore) {
          throw new InventoryServiceError(
            'New stock quantity is the same as current stock',
            400,
          );
        }

        stockAfter = data.stockQuantity;
        movementType = InventoryMovementType.ADJUSTMENT;
        break;
      }

      default: {
        throw new InventoryServiceError(
          'Invalid inventory movement type',
          400,
        );
      }
    }

    // Calculate signed inventory movement
    const movementQuantity = stockAfter - stockBefore;

    // Prevent values exceeding PostgreSQL Int range
    if (stockAfter > MAX_STOCK_VALUE) {
      throw new InventoryServiceError(
        'Stock quantity exceeds the allowed limit',
        400,
      );
    }

    // Update stock only if it has not changed since our read
    const updateResult = await tx.product.updateMany({
      where: {
        id: productId,
        stockQuantity: stockBefore,
      },
      data: {
        stockQuantity: stockAfter,
      },
    });

    // Detect concurrent inventory changes
    if (updateResult.count !== 1) {
      throw new InventoryServiceError(
        'Inventory has changed. Please try again',
        409,
      );
    }

    // Record inventory movement
    const movement = await tx.inventoryMovement.create({
      data: {
        productId,
        type: movementType,
        quantity: movementQuantity,
        stockBefore,
        stockAfter,
        description: data.description,
        createdById,
      },
    });

    return {
      productId,
      stockBefore,
      stockAfter,
      movement,
    };
  });
}

// Get product inventory history
export async function getInventoryHistory(
  productId: string,
  page: number = 1,
  limit: number = 20,
  type?: InventoryMovementType,
) {
  // Check whether product exists
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true },
  });

  if (!product) {
    throw new InventoryServiceError('Product not found', 404);
  }

  // Calculate pagination
  const skip = (page - 1) * limit;

  // Build query filter
  const where = {
    productId,
    ...(type && { type }),
  };

  // Get total count and inventory movements
  const [totalItems, movements] = await prisma.$transaction([
    prisma.inventoryMovement.count({
      where,
    }),

    prisma.inventoryMovement.findMany({
      where,
      orderBy: [
        { createdAt: 'desc' },
        { id: 'desc' },
      ],
      skip,
      take: limit,
    }),
  ]);

  // Calculate pagination information
  const totalPages = Math.ceil(totalItems / limit);

  return {
    movements,
    pagination: {
      page,
      limit,
      totalItems,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
  };
}