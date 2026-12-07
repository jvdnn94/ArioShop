import { Router } from "express";
import { createCheckout, previewCoupon } from "../controllers/checkout.controller";
import { authenticate } from "../middlewares/auth.middleware";
import { validateMW } from "../middlewares/validate.middleware";
import { checkoutCouponSchema, checkoutSchema } from "../validators/checkout.validator";

const router = Router();

router.post(
  "/",
  authenticate,
  validateMW(checkoutSchema),
  createCheckout,
);

router.post(
  "/preview-coupon",
  authenticate,
  validateMW(checkoutCouponSchema),
  previewCoupon,
);

export default router;