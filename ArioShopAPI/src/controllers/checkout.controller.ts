import type { Request, Response, NextFunction } from "express";
import {
  createCheckoutOrder,
  previewCheckoutCoupon,
} from "../services/checkout.service";

export async function previewCoupon(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = res.locals.userId;
    const { couponCode } = res.locals.validatedBody;

    const result = await previewCheckoutCoupon(userId, couponCode);

    res.status(200).json({
      message: "Coupon validated successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function createCheckout(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = res.locals.userId;
    const validatedData = res.locals.validatedBody;

    const order = await createCheckoutOrder(userId, validatedData);

    res.status(201).json({
      message: "Order created successfully",
      data: order,
    });
  } catch (error) {
    next(error);
  }
}
