
import type { Request, Response, NextFunction } from "express";

import {
  createCheckoutOrder,
  previewCheckoutCoupon,
  CheckoutError,
} from "../services/checkout.service";

import type {
  CheckoutInput,
  CheckoutCouponInput,
} from "../validators/checkout.validator";

// Handle checkout-specific errors
function handleCheckoutError(
  error: unknown,
  res: Response,
  next: NextFunction,
): void {
  if (error instanceof CheckoutError) {
    // Expose expected business errors (4xx)
    if (error.statusCode >= 400 && error.statusCode < 500) {
      res.status(error.statusCode).json({
        message: error.message,
      });
      return;
    }

    // Internal checkout errors should be handled centrally
    next(error);
    return;
  }

  next(error);
}

export async function previewCoupon(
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

    const { couponCode } = req.body as CheckoutCouponInput;

    const result = await previewCheckoutCoupon(
      req.user.id,
      couponCode,
    );

    res.status(200).json({
      message: "Coupon validated successfully",
      data: result,
    });
  } catch (error: unknown) {
    handleCheckoutError(error, res, next);
  }
}

export async function createCheckout(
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

    const validatedData = req.body as CheckoutInput;

    const order = await createCheckoutOrder(
      req.user.id,
      validatedData,
    );

    res.status(201).json({
      message: "Order created successfully",
      data: order,
    });
  } catch (error: unknown) {
    handleCheckoutError(error, res, next);
  }
}
