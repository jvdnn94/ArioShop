import type {
  Request,
  Response,
  NextFunction,
} from 'express';

import {
  updateInventory,
  getInventoryHistory,
  InventoryServiceError,
} from '../services/inventory.service';

import type {
  InventoryMovementInput,
  InventoryHistoryQuery,
} from '../validators/inventory.validator';

// Update product inventory
export async function updateInventoryController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    // Check authenticated user
    if (!req.user) {
      return res.status(401).json({
        message: 'Authentication required',
      });
    }

    // Get product ID from route parameters
    const productId = req.params.productId;

    if (typeof productId !== 'string') {
      return res.status(400).json({
        message: 'Invalid product ID',
      });
    }

    // Get inventory data from request body
    const data = req.body as InventoryMovementInput;

    // Update inventory
    const result = await updateInventory(
      productId,
      data,
      req.user.id,
    );

    return res.status(200).json({
      message: 'Inventory updated successfully',
      ...result,
    });
  } catch (error: unknown) {
    if (error instanceof InventoryServiceError) {
      return res.status(error.statusCode).json({
        message: error.message,
      });
    }

    return next(error);
  }
}

// Get product inventory history
export async function getInventoryHistoryController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    // Get product ID from route parameters
    const productId = req.params.productId;

    if (typeof productId !== 'string') {
      return res.status(400).json({
        message: 'Invalid product ID',
      });
    }

    // Get validated query parameters
    const query = res.locals.validatedQuery as InventoryHistoryQuery;

    const { page, limit, type } = query;

    // Get inventory history
    const result = await getInventoryHistory(
      productId,
      page,
      limit,
      type,
    );

    return res.status(200).json({
      message: 'Inventory history retrieved successfully',
      productId,
      ...result,
    });
  } catch (error: unknown) {
    if (error instanceof InventoryServiceError) {
      return res.status(error.statusCode).json({
        message: error.message,
      });
    }

    return next(error);
  }
}