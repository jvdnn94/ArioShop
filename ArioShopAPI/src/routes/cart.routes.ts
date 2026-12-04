import { Router } from "express";

import {
  getCartController,
  addCartItemController,
  updateCartItemController,
  removeCartItemController,
  saveCartItem,
  moveSavedItem,
  deleteSavedItem,
  getSavedCartItems,
} from "../controllers/cart.controller";

import { applyCartCouponSchema } from "../validators/coupon.validator";
import { authenticate } from "../middlewares/auth.middleware";
import { validateMW } from "../middlewares/validate.middleware";

import {
  addCartItemSchema,
  updateCartItemSchema,
} from "../validators/cart.validator";

const router = Router();

// All cart routes require authentication
router.use(authenticate);

// Get cart
router.get("/", getCartController);

// Add item
router.post("/items", validateMW(addCartItemSchema), addCartItemController);

// Update item quantity
router.patch(
  "/items/:itemId",
  validateMW(updateCartItemSchema),
  updateCartItemController,
);

// Remove item
router.delete("/items/:itemId", removeCartItemController);

// Saved cart
router.post("/items/:itemId/save", saveCartItem);

router.get("/saved", getSavedCartItems);

router.post("/saved/items/:itemId/move", moveSavedItem);

router.delete("/saved/items/:itemId", deleteSavedItem);

export default router;
