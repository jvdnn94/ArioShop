
import { Router } from "express";

import {
  createSpecificationTemplateController,
  getSpecificationTemplateByCategoryController,
  addSpecificationFieldController,
  updateSpecificationFieldController,
  deleteSpecificationFieldController,
} from "../controllers/specification.controller";

import {
  createSpecificationTemplateSchema,
  specificationFieldSchema,
  updateSpecificationFieldSchema,
} from "../validators/specification.validator";

import { authenticate } from "../middlewares/auth.middleware";
import { authorize } from "../middlewares/authorize.middleware";
import { validateMW } from "../middlewares/validate.middleware";

import { UserRole } from "../generated/prisma/client";

const router = Router();

// Public: Get specification template by category
router.get(
  "/:categoryId",
  getSpecificationTemplateByCategoryController,
);

// Admin authentication and authorization
const adminAccess = [
  authenticate,
  authorize(UserRole.ADMIN, UserRole.SUPER_ADMIN),
];

// Create specification template
router.post(
  "/admin",
  ...adminAccess,
  validateMW(createSpecificationTemplateSchema),
  createSpecificationTemplateController,
);

// Add specification field
router.post(
  "/admin/:templateId/fields",
  ...adminAccess,
  validateMW(specificationFieldSchema),
  addSpecificationFieldController,
);

// Update specification field
router.patch(
  "/admin/fields/:fieldId",
  ...adminAccess,
  validateMW(updateSpecificationFieldSchema),
  updateSpecificationFieldController,
);

// Delete specification field
router.delete(
  "/admin/fields/:fieldId",
  ...adminAccess,
  deleteSpecificationFieldController,
);

export default router;
