import type {
  Request,
  Response,
  NextFunction,
} from 'express';

import {
  getCategoryTree,
  getCategoryById,
  CategoryServiceError,
  getCategoryProducts,
  createCategory,
  updateCategory,
  deactivateCategory,
  activateCategory,
  deleteCategory,
} from '../services/category.service';
import { CreateCategoryInput, UpdateCategoryInput } from '../validators/category.validator';

export async function getCategoryTreeController(
  _req: Request,
  res: Response,
): Promise<void> {
  const categories = await getCategoryTree();

  res.status(200).json({
    categories,
  });
}

// Get category details
export async function getCategoryByIdController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    // Get category ID from route parameters
    const categoryId = req.params.categoryId;

    if (typeof categoryId !== 'string') {
      res.status(400).json({
        message: 'Invalid category ID',
      });
      return;
    }

    // Get category details
    const category = await getCategoryById(categoryId);

    res.status(200).json({
      category,
    });
  } catch (error: unknown) {
    if (error instanceof CategoryServiceError) {
      res.status(error.statusCode).json({
        message: error.message,
      });
      return;
    }

    next(error);
  }
}

// Get products of a category
export async function getCategoryProductsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    // Get category ID from route parameters
    const categoryId = req.params.categoryId;

    if (typeof categoryId !== 'string') {
      res.status(400).json({
        message: 'Invalid category ID',
      });
      return;
    }

    // Get validated query parameters
    const query = res.locals.validatedQuery as {
      page: number;
      limit: number;
    };

    const { page, limit } = query;

    // Get category products
    const result = await getCategoryProducts(
      categoryId,
      page,
      limit,
    );

    res.status(200).json({
      message: 'Category products retrieved successfully',
      categoryId,
      ...result,
    });
  } catch (error: unknown) {
    if (error instanceof CategoryServiceError) {
      res.status(error.statusCode).json({
        message: error.message,
      });
      return;
    }

    next(error);
  }
}

// Create a new category
export async function createCategoryController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    // Get category data from request body
    const data = req.body as CreateCategoryInput;

    // Create category
    const category = await createCategory(data);

    res.status(201).json({
      message: 'Category created successfully',
      category,
    });
  } catch (error: unknown) {
    if (error instanceof CategoryServiceError) {
      res.status(error.statusCode).json({
        message: error.message,
      });
      return;
    }

    next(error);
  }
}

export async function updateCategoryController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const categoryId = req.params.categoryId;

    if (typeof categoryId !== 'string') {
      res.status(400).json({
        message: 'Invalid category ID',
      });
      return;
    }

    const data = req.body as UpdateCategoryInput;

    const category = await updateCategory(categoryId, data);

    res.status(200).json({
      message: 'Category updated successfully',
      category,
    });
  } catch (error: unknown) {
    if (error instanceof CategoryServiceError) {
      res.status(error.statusCode).json({
        message: error.message,
      });
      return;
    }

    next(error);
  }
}

export async function deactivateCategoryController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const categoryId = req.params.categoryId;

    if (typeof categoryId !== 'string') {
      res.status(400).json({
        message: 'Invalid category ID',
      });
      return;
    }

    const category = await deactivateCategory(categoryId);

    res.status(200).json({
      message: 'Category deactivated successfully',
      category,
    });
  } catch (error: unknown) {
    if (error instanceof CategoryServiceError) {
      res.status(error.statusCode).json({
        message: error.message,
      });
      return;
    }

    next(error);
  }
}

export async function activateCategoryController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const categoryId = req.params.categoryId;

    if (typeof categoryId !== 'string') {
      res.status(400).json({
        message: 'Invalid category ID',
      });
      return;
    }

    const category = await activateCategory(categoryId);

    res.status(200).json({
      message: 'Category activated successfully',
      category,
    });
  } catch (error: unknown) {
    if (error instanceof CategoryServiceError) {
      res.status(error.statusCode).json({
        message: error.message,
      });
      return;
    }

    next(error);
  }
}

export async function deleteCategoryController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const categoryId = req.params.categoryId;

    if (typeof categoryId !== 'string') {
      res.status(400).json({
        message: 'Invalid category ID',
      });
      return;
    }

    await deleteCategory(categoryId);

    res.status(200).json({
      message: 'Category deleted successfully',
    });
  } catch (error: unknown) {
    if (error instanceof CategoryServiceError) {
      res.status(error.statusCode).json({
        message: error.message,
      });
      return;
    }

    next(error);
  }
}