import { Router } from "express";

import {
  login,
  register,
  refresh,
  logout,
  logoutAll,
} from "../controllers/auth.controller";

import { authenticate } from "../middlewares/auth.middleware";
import { loginSchema, registerSchema } from "../validators/auth.validator";
import { validateMW } from "../middlewares/validate.middleware";

const router = Router();

router.post("/register", validateMW(registerSchema), register);
router.post("/login", validateMW(loginSchema), login);

router.post("/refresh", refresh);
router.post("/logout", logout);
router.post("/logout-all", authenticate, logoutAll);

export default router;
