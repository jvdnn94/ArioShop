import { Router } from "express";
import { createCheckout } from "../controllers/checkout.controller";
import { authenticate } from "../middlewares/auth.middleware";
import { validateMW } from "../middlewares/validate.middleware";
import { checkoutSchema } from "../validators/checkout.validator";

const router = Router();

router.post(
  "/",
  authenticate,
  validateMW(checkoutSchema),
  createCheckout,
);

export default router;