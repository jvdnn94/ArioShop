import type { Request, Response, NextFunction } from "express";

import {
  addWishlistItem,
  removeWishlistItem,
  getWishlist,
  isProductInWishlist,
  WishlistServiceError,
} from "../services/wishlist.service";

function handleWishlistError(
  error: unknown,
  res: Response,
  next: NextFunction,
): void {
  if (error instanceof WishlistServiceError) {
    res.status(error.statusCode).json({
      message: error.message,
    });
    return;
  }

  next(error);
}

// Add product to wishlist
export async function addWishlistItemController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ message: "Authentication required" });
      return;
    }

    const productId = req.params.productId;

    if (typeof productId !== "string" || !productId.trim()) {
      res.status(400).json({
        message: "Invalid product ID",
      });
      return;
    }

    const item = await addWishlistItem(req.user.id, productId);

    res.status(201).json({
      message: "Product added to wishlist",
      item,
    });
  } catch (error) {
    handleWishlistError(error, res, next);
  }
}

// Remove product from wishlist
export async function removeWishlistItemController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ message: "Authentication required" });
      return;
    }

    const productId = req.params.productId;

    if (typeof productId !== "string" || !productId.trim()) {
      res.status(400).json({
        message: "Invalid product ID",
      });
      return;
    }

    const result = await removeWishlistItem(req.user.id, productId);

    res.status(200).json({
      message: result.removed
        ? "Product removed from wishlist"
        : "Product was not in wishlist",
      ...result,
    });
  } catch (error) {
    handleWishlistError(error, res, next);
  }
}

// Get user's wishlist
export async function getWishlistController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ message: "Authentication required" });
      return;
    }

    const wishlist = await getWishlist(req.user.id);

    res.status(200).json({
      items: wishlist,
      count: wishlist.length,
    });
  } catch (error) {
    handleWishlistError(error, res, next);
  }
}

// Check product in wishlist
export async function checkWishlistItemController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ message: "Authentication required" });
      return;
    }

    const productId = req.params.productId;

    if (typeof productId !== "string" || !productId.trim()) {
      res.status(400).json({
        message: "Invalid product ID",
      });
      return;
    }

    const result = await isProductInWishlist(req.user.id, productId);

    res.status(200).json(result);
  } catch (error) {
    handleWishlistError(error, res, next);
  }
}
