import type {
  Request,
  Response,
  NextFunction,
} from "express";

import {
  createSpecificationTemplate,
  getSpecificationTemplateByCategory,
  addSpecificationField,
  updateSpecificationField,
  deleteSpecificationField,
} from "../services/specification.service";

import { ZodError } from "zod";

const handleValidationError = (error: ZodError, res: Response) => {
  return res.status(400).json({
    message: "Validation error",
    errors: error.issues,
  });
};

const handleControllerError = (
  error: unknown,
  res: Response,
  next: NextFunction,
) => {
  if (error instanceof ZodError) {
    return handleValidationError(error, res);
  }

  if (error instanceof Error) {
    const notFoundErrors = [
      "Category not found",
      "Specification template not found",
      "Specification field not found",
    ];

    const conflictErrors = [
      "Specification template already exists",
      "Specification template or one of its field keys already exists",
      "Specification field key already exists",
      "Cannot delete specification field because it is used by products",
      "Cannot change data type because this field is already used by products",
      "Cannot remove options that are already used by products",
    ];

    if (notFoundErrors.includes(error.message)) {
      return res.status(404).json({ message: error.message });
    }

    if (conflictErrors.includes(error.message)) {
      return res.status(409).json({ message: error.message });
    }
  }

  return next(error);
};

export const createSpecificationTemplateController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const result = await createSpecificationTemplate(req.body);

    return res.status(201).json({
      message: "Specification template created successfully",
      data: result,
    });
  } catch (error) {
    return handleControllerError(error, res, next);
  }
};

// Get specification template by category
export const getSpecificationTemplateByCategoryController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
   const categoryId = req.params.categoryId as string;

    const result = await getSpecificationTemplateByCategory(categoryId);

    return res.status(200).json({
      message: "Specification template retrieved successfully",
      data: result,
    });
  } catch (error) {
    return handleControllerError(error, res, next);
  }
};

// Add specification field
export const addSpecificationFieldController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const templateId = req.params.templateId as string;

    const result = await addSpecificationField(templateId, req.body);

    return res.status(201).json({
      message: "Specification field added successfully",
      data: result,
    });
  } catch (error) {
    return handleControllerError(error, res, next);
  }
};

// Update specification field
export const updateSpecificationFieldController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const fieldId = req.params.fieldId as string;

    const result = await updateSpecificationField(fieldId, req.body);

    return res.status(200).json({
      message: "Specification field updated successfully",
      data: result,
    });
  } catch (error) {
    return handleControllerError(error, res, next);
  }
};

// Delete specification field
export const deleteSpecificationFieldController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const fieldId = req.params.fieldId as string;

    await deleteSpecificationField(fieldId);

    return res.status(200).json({
      message: "Specification field deleted successfully",
    });
  } catch (error) {
    return handleControllerError(error, res, next);
  }
};