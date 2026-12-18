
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

// Update variant inventory
export async function updateInventoryController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    if (!req.user) {
      return res.status(401).json({
        message: 'Authentication required',
      });
    }

    const variantId = req.params.variantId;

    if (typeof variantId !== 'string') {
      return res.status(400).json({
        message: 'Invalid variant ID',
      });
    }

    const data = req.body as InventoryMovementInput;

    const result = await updateInventory(
      variantId,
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

// Get variant inventory history
export async function getInventoryHistoryController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const variantId = req.params.variantId;

    if (typeof variantId !== 'string') {
      return res.status(400).json({
        message: 'Invalid variant ID',
      });
    }

    const query = res.locals.validatedQuery as InventoryHistoryQuery;

    const { page, limit, type } = query;

    const result = await getInventoryHistory(
      variantId,
      page,
      limit,
      type,
    );

    return res.status(200).json({
      message: 'Inventory history retrieved successfully',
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
