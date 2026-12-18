
import type {
  Request,
  Response,
  NextFunction,
} from "express";

import {
  getActiveBanners,
  getAdminBanners,
  getBannerById,
  createBanner,
  updateBanner,
  deleteBanner,
  reorderBanners,
  BannerServiceError,
} from "../services/banner.service";

import {
  publicBannerQuerySchema,
  adminBannerQuerySchema,
  type CreateBannerInput,
  type UpdateBannerInput,
  type ReorderBannersInput,
} from "../validators/banner.validator";

import { ZodError } from "zod";

// Handle validation errors
function handleValidationError(
  error: ZodError,
  res: Response,
): void {
  res.status(400).json({
    message: "Validation failed",
    errors: error.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    })),
  });
}

// Handle service errors
function handleControllerError(
  error: unknown,
  res: Response,
  next: NextFunction,
): void {
  if (error instanceof BannerServiceError) {
    res.status(error.statusCode).json({
      message: error.message,
    });
    return;
  }

  if (error instanceof ZodError) {
    handleValidationError(error, res);
    return;
  }

  next(error);
}

// Get active public banners
export async function getActiveBannersController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = publicBannerQuerySchema.parse(req.query);

    const banners = await getActiveBanners(query);

    res.status(200).json({
      message: "Active banners retrieved successfully",
      data: banners,
    });
  } catch (error: unknown) {
    handleControllerError(error, res, next);
  }
}

// Get admin banners
export async function getAdminBannersController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const filters = adminBannerQuerySchema.parse(req.query);

    const result = await getAdminBanners(filters);

    res.status(200).json({
      message: "Banners retrieved successfully",
      data: result,
    });
  } catch (error: unknown) {
    handleControllerError(error, res, next);
  }
}

// Get banner by ID
export async function getBannerByIdController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const bannerId = req.params.id;

    if (typeof bannerId !== "string") {
      res.status(400).json({
        message: "Invalid banner ID",
      });
      return;
    }

    const banner = await getBannerById(bannerId);

    res.status(200).json({
      message: "Banner retrieved successfully",
      data: banner,
    });
  } catch (error: unknown) {
    handleControllerError(error, res, next);
  }
}

// Create banner
export async function createBannerController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = req.body as CreateBannerInput;

    const banner = await createBanner(data);

    res.status(201).json({
      message: "Banner created successfully",
      data: banner,
    });
  } catch (error: unknown) {
    handleControllerError(error, res, next);
  }
}

// Update banner
export async function updateBannerController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const bannerId = req.params.id;

    if (typeof bannerId !== "string") {
      res.status(400).json({
        message: "Invalid banner ID",
      });
      return;
    }

    const data = req.body as UpdateBannerInput;

    const banner = await updateBanner(bannerId, data);

    res.status(200).json({
      message: "Banner updated successfully",
      data: banner,
    });
  } catch (error: unknown) {
    handleControllerError(error, res, next);
  }
}

// Delete banner
export async function deleteBannerController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const bannerId = req.params.id;

    if (typeof bannerId !== "string") {
      res.status(400).json({
        message: "Invalid banner ID",
      });
      return;
    }

    await deleteBanner(bannerId);

    res.status(200).json({
      message: "Banner deleted successfully",
    });
  } catch (error: unknown) {
    handleControllerError(error, res, next);
  }
}

// Reorder banners
export async function reorderBannersController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = req.body as ReorderBannersInput;

    const result = await reorderBanners(data);

    res.status(200).json({
      message: "Banners reordered successfully",
      data: result,
    });
  } catch (error: unknown) {
    handleControllerError(error, res, next);
  }
}
