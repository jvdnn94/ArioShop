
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

// Manage variant inventory
export async function updateInventory(
  variantId: string,
  data: InventoryMovementInput,
  createdById: string,
) {
  return prisma.$transaction(async (tx) => {
    const variant = await tx.productVariant.findUnique({
      where: {
        id: variantId,
      },
      select: {
        id: true,
        productId: true,
        stockQuantity: true,
        reservedQuantity: true,
      },
    });

    if (!variant) {
      throw new InventoryServiceError(
        'Product variant not found',
        404,
      );
    }

    const stockBefore = variant.stockQuantity;
    const reservedQuantity = variant.reservedQuantity;

    let stockAfter: number;
    let movementType: InventoryMovementType;

    switch (data.type) {
      case 'RESTOCK': {
        stockAfter = stockBefore + data.quantity;
        movementType = InventoryMovementType.RESTOCK;
        break;
      }

      case 'DAMAGE': {
        if (data.quantity > stockBefore - reservedQuantity) {
          throw new InventoryServiceError(
            'Insufficient available stock for this operation',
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

        if (data.stockQuantity < reservedQuantity) {
          throw new InventoryServiceError(
            'Stock quantity cannot be lower than reserved quantity',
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

    if (
      stockAfter < 0 ||
      stockAfter > MAX_STOCK_VALUE
    ) {
      throw new InventoryServiceError(
        'Stock quantity exceeds the allowed limit',
        400,
      );
    }

    const movementQuantity = stockAfter - stockBefore;

    // Update variant stock with concurrency protection
    const updateResult = await tx.productVariant.updateMany({
      where: {
        id: variantId,
        stockQuantity: stockBefore,
        reservedQuantity: {
          lte: stockAfter,
        },
      },
      data: {
        stockQuantity: stockAfter,
      },
    });

    if (updateResult.count !== 1) {
      throw new InventoryServiceError(
        'Inventory has changed or stock is reserved. Please try again',
        409,
      );
    }

    // Record inventory movement
    const movement = await tx.inventoryMovement.create({
      data: {
        productId: variant.productId,
        variantId: variant.id,
        type: movementType,
        quantity: movementQuantity,
        stockBefore,
        stockAfter,
        description: data.description,
        createdById,
      },
    });

    return {
      productId: variant.productId,
      variantId: variant.id,
      stockBefore,
      stockAfter,
      availableStock: stockAfter - reservedQuantity,
      movement,
    };
  });
}

// Get variant inventory history
export async function getInventoryHistory(
  variantId: string,
  page: number = 1,
  limit: number = 20,
  type?: InventoryMovementType,
) {
  const variant = await prisma.productVariant.findUnique({
    where: {
      id: variantId,
    },
    select: {
      id: true,
      productId: true,
    },
  });

  if (!variant) {
    throw new InventoryServiceError(
      'Product variant not found',
      404,
    );
  }

  const skip = (page - 1) * limit;

  const where = {
    variantId,
    ...(type && { type }),
  };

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

  const totalPages = Math.ceil(totalItems / limit);

  return {
    productId: variant.productId,
    variantId: variant.id,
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
