import { Router } from "express";
import { UserRole } from '../generated/prisma/client';

import {
  createCouponController,
  updateCouponController,
  getCouponsController,
  getCouponByIdController,
  updateCouponStatusController,
} from "../controllers/coupon.controller";

import { authenticate } from "../middlewares/auth.middleware";
import { authorize } from "../middlewares/authorize.middleware";
import { validateMW } from "../middlewares/validate.middleware";

import {
  createCouponSchema,
  updateCouponSchema,
  couponQuerySchema,
} from "../validators/coupon.validator";

const router = Router();

router.use(authenticate, authorize(UserRole.ADMIN, UserRole.SUPER_ADMIN));

// Create coupon
router.post("/", validateMW(createCouponSchema), createCouponController);

// Get all coupons
router.get("/", validateMW(couponQuerySchema, "query"), getCouponsController);

// Get coupon by ID
router.get("/:id", getCouponByIdController);

// Update coupon
router.patch("/:id", validateMW(updateCouponSchema), updateCouponController);

// Update coupon status
router.patch("/:id/status", updateCouponStatusController);

export default router;
