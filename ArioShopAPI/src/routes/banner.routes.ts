
import { Router } from "express";

import {
  getActiveBannersController,
  getAdminBannersController,
  getBannerByIdController,
  createBannerController,
  updateBannerController,
  deleteBannerController,
  reorderBannersController,
} from "../controllers/banner.controller";

import { authenticate } from "../middlewares/auth.middleware";
import { authorize } from "../middlewares/authorize.middleware";
import { validateMW } from "../middlewares/validate.middleware";

import {
  createBannerSchema,
  updateBannerSchema,
  reorderBannersSchema,
} from "../validators/banner.validator";

import { UserRole } from "../generated/prisma/client";

const router = Router();

// Public active banners
router.get("/active", getActiveBannersController);

// Admin authentication and authorization
const adminAccess = [
  authenticate,
  authorize(UserRole.ADMIN, UserRole.SUPER_ADMIN),
];

// Get admin banners
router.get(
  "/admin",
  ...adminAccess,
  getAdminBannersController,
);

// Reorder banners
router.patch(
  "/admin/reorder",
  ...adminAccess,
  validateMW(reorderBannersSchema),
  reorderBannersController,
);

// Get banner by ID
router.get(
  "/admin/:id",
  ...adminAccess,
  getBannerByIdController,
);

// Create banner
router.post(
  "/admin",
  ...adminAccess,
  validateMW(createBannerSchema),
  createBannerController,
);

// Update banner
router.patch(
  "/admin/:id",
  ...adminAccess,
  validateMW(updateBannerSchema),
  updateBannerController,
);

// Delete banner
router.delete(
  "/admin/:id",
  ...adminAccess,
  deleteBannerController,
);

export default router;
