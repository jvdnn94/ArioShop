import type { Request, Response, NextFunction } from "express";

import {
  getCart,
  addCartItem,
  updateCartItem,
  removeCartItem,
  CartServiceError,

  moveCartItemToSaved,
  moveSavedItemToCart,
  removeSavedItem,
  getSavedCart,
} from "../services/cart.service";

// Get cart
export async function getCartController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({
        message: "Authentication required",
      });
      return;
    }

    const cart = await getCart(req.user.id);

    res.status(200).json({
      message: "Cart retrieved successfully",
      cart,
    });
  } catch (error: unknown) {
    if (error instanceof CartServiceError) {
      res.status(error.statusCode).json({
        message: error.message,
      });
      return;
    }

    next(error);
  }
}

// Add item to cart
export async function addCartItemController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({
        message: "Authentication required",
      });
      return;
    }

    const { productId, quantity } = req.body as {
      productId: string;
      quantity: number;
    };

    const item = await addCartItem(req.user.id, productId, quantity);

    res.status(201).json({
      message: "Product added to cart successfully",
      item,
    });
  } catch (error: unknown) {
    if (error instanceof CartServiceError) {
      res.status(error.statusCode).json({
        message: error.message,
      });
      return;
    }

    next(error);
  }
}

// Update cart item quantity
export async function updateCartItemController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({
        message: "Authentication required",
      });
      return;
    }

    const itemId = req.params.itemId;

    if (typeof itemId !== "string") {
      res.status(400).json({
        message: "Invalid cart item ID",
      });
      return;
    }

    const { quantity } = req.body as {
      quantity: number;
    };

    const item = await updateCartItem(req.user.id, itemId, quantity);

    res.status(200).json({
      message: "Cart item updated successfully",
      item,
    });
  } catch (error: unknown) {
    if (error instanceof CartServiceError) {
      res.status(error.statusCode).json({
        message: error.message,
      });
      return;
    }

    next(error);
  }
}

// Remove item from cart
export async function removeCartItemController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({
        message: "Authentication required",
      });
      return;
    }

    const itemId = req.params.itemId;

    if (typeof itemId !== "string") {
      res.status(400).json({
        message: "Invalid cart item ID",
      });
      return;
    }

    await removeCartItem(req.user.id, itemId);

    res.status(200).json({
      message: "Product removed from cart successfully",
    });
  } catch (error: unknown) {
    if (error instanceof CartServiceError) {
      res.status(error.statusCode).json({
        message: error.message,
      });
      return;
    }

    next(error);
  }
}


export async function saveCartItem(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({
        message: "Authentication required",
      });
      return;
    }

    const { itemId } = req.params;

    if (typeof itemId !== "string") {
      res.status(400).json({
        message: "Invalid item ID",
      });
      return;
    }

    const result = await moveCartItemToSaved(
      req.user.id,
      itemId,
    );

    res.status(200).json(result);
  } catch (error: unknown) {
    if (error instanceof CartServiceError) {
      res.status(error.statusCode).json({
        message: error.message,
      });
      return;
    }

    next(error);
  }
}

export async function moveSavedItem(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({
        message: "Authentication required",
      });
      return;
    }

    const itemId = req.params.itemId;

    if (typeof itemId !== "string") {
      res.status(400).json({
        message: "Invalid item ID",
      });
      return;
    }

    const result = await moveSavedItemToCart(
      req.user.id,
      itemId,
    );

    res.status(200).json(result);
  } catch (error: unknown) {
    if (error instanceof CartServiceError) {
      res.status(error.statusCode).json({
        message: error.message,
      });
      return;
    }

    next(error);
  }
}

export async function deleteSavedItem(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({
        message: "Authentication required",
      });
      return;
    }

    const itemId = req.params.itemId;

    if (typeof itemId !== "string") {
      res.status(400).json({
        message: "Invalid item ID",
      });
      return;
    }

    const result = await removeSavedItem(
      req.user.id,
      itemId,
    );

    res.status(200).json(result);
  } catch (error: unknown) {
    if (error instanceof CartServiceError) {
      res.status(error.statusCode).json({
        message: error.message,
      });
      return;
    }

    next(error);
  }
}

export async function getSavedCartItems(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({
        message: "Authentication required",
      });
      return;
    }

    const result = await getSavedCart(req.user.id);

    res.status(200).json(result);
  } catch (error: unknown) {
    if (error instanceof CartServiceError) {
      res.status(error.statusCode).json({
        message: error.message,
      });
      return;
    }

    next(error);
  }
}