import type { Request, Response, NextFunction } from "express";

import {
  createCoupon,
  updateCoupon,
  getCoupons,
  getCouponById,
  updateCouponStatus,
} from "../services/coupon.service";

import type { CouponQueryInput } from "../validators/coupon.validator";

function getCouponId(req: Request): string {
  const id = req.params.id;

  if (typeof id !== "string") {
    throw new Error("Invalid coupon ID");
  }

  return id;
}

// Create coupon
export async function createCouponController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const coupon = await createCoupon(req.body);

    res.status(201).json({
      message: "Coupon created successfully",
      data: coupon,
    });
  } catch (error) {
    next(error);
  }
}

// Update coupon
export async function updateCouponController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const coupon = await updateCoupon(getCouponId(req), req.body);

    res.status(200).json({
      message: "Coupon updated successfully",
      data: coupon,
    });
  } catch (error) {
    next(error);
  }
}

// Get coupons
export async function getCouponsController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const { page, limit, isActive } = res.locals.validatedQuery as CouponQueryInput;

    const result = await getCoupons(page, limit, isActive);

    res.status(200).json({
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

// Get coupon by ID
export async function getCouponByIdController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const coupon = await getCouponById(getCouponId(req));

    res.status(200).json({
      data: coupon,
    });
  } catch (error) {
    next(error);
  }
}

// Update coupon status
export async function updateCouponStatusController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const coupon = await updateCouponStatus(
      getCouponId(req),
      req.body.isActive,
    );

    res.status(200).json({
      message: "Coupon status updated successfully",
      data: coupon,
    });
  } catch (error) {
    next(error);
  }
}
