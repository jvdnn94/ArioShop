import type { Request, Response, NextFunction } from "express";

import {
  createProduct,
  updateProduct,
  deactivateProduct,
  ProductServiceError,
  activateProduct,
  getProducts,
  getProductBySlug,
} from "../services/product.service";
import type {
  CreateProductInput,
  GetProductsQuery,
  UpdateProductInput,
} from "../validators/product.validator";

// Parse multipart/form-data fields
function parseProductBody(
  body: Record<string, unknown>,
): Record<string, unknown> {
  const parsedBody = { ...body };

  if (typeof parsedBody.variants === "string") {
    try {
      parsedBody.variants = JSON.parse(parsedBody.variants);
    } catch {
      throw new Error("Invalid variants JSON format");
    }
  }

  return parsedBody;
}

// Create product

export async function createProductController(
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

    const data = req.body as CreateProductInput;

    const product = await createProduct(data, req.user.id);

    res.status(201).json({
      message: "Product created successfully",
      product,
    });
  } catch (error: unknown) {
    if (error instanceof ProductServiceError) {
      res.status(error.statusCode).json({
        message: error.message,
      });
      return;
    }

    next(error);
  }
}

export async function updateProductController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const productId = req.params.productId;

    if (typeof productId !== "string") {
      res.status(400).json({
        message: "Invalid product ID",
      });
      return;
    }
    const data = req.body as UpdateProductInput;

    const product = await updateProduct(productId, data);

    res.status(200).json({
      message: "Product updated successfully",
      product,
    });
  } catch (error: unknown) {
    if (error instanceof ProductServiceError) {
      res.status(error.statusCode).json({
        message: error.message,
      });
      return;
    }

    next(error);
  }
}

// Update product

// Deactivate product
export async function deactivateProductController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const productId = req.params.productId;

    if (typeof productId !== "string") {
      res.status(400).json({
        message: "Invalid product ID",
      });
      return;
    }

    const product = await deactivateProduct(productId);

    res.status(200).json({
      message: "Product deactivated successfully",
      product,
    });
  } catch (error: unknown) {
    if (error instanceof ProductServiceError) {
      res.status(error.statusCode).json({
        message: error.message,
      });
      return;
    }

    next(error);
  }
}

// Activate product
export async function activateProductController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const productId = req.params.productId;

    if (typeof productId !== "string") {
      res.status(400).json({
        message: "Invalid product ID",
      });
      return;
    }

    const product = await activateProduct(productId);

    res.status(200).json({
      message: "Product activated successfully",
      product,
    });
  } catch (error: unknown) {
    if (error instanceof ProductServiceError) {
      res.status(error.statusCode).json({
        message: error.message,
      });
      return;
    }

    next(error);
  }
}

// Get all products
export async function getProductsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = res.locals.validatedQuery as GetProductsQuery;

    const result = await getProducts(query);

    res.status(200).json(result);
  } catch (error: unknown) {
    if (error instanceof ProductServiceError) {
      res.status(error.statusCode).json({
        message: error.message,
      });
      return;
    }

    next(error);
  }
}

// Get product details by slug
export async function getProductBySlugController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const slug = req.params.slug;

    if (typeof slug !== "string") {
      res.status(400).json({
        message: "Invalid product slug",
      });
      return;
    }

    const product = await getProductBySlug(slug);

    res.status(200).json({
      product,
    });
  } catch (error: unknown) {
    if (error instanceof ProductServiceError) {
      res.status(error.statusCode).json({
        message: error.message,
      });
      return;
    }

    next(error);
  }
}
