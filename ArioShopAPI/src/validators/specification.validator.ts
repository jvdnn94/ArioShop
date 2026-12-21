
import { z } from "zod";

// ===============================
// Specification field
// ===============================

export const specificationDataTypeSchema = z.enum([
  "TEXT",
  "NUMBER",
  "BOOLEAN",
  "SELECT",
]);

export const specificationFieldSchema = z
  .object({
    id: z.string().trim().min(1).optional(),

    key: z
      .string()
      .trim()
      .min(1, "Field key is required")
      .max(100)
      .regex(
        /^[a-zA-Z][a-zA-Z0-9_]*$/,
        "Field key must start with a letter and contain only letters, numbers and underscores",
      ),

    label: z.string().trim().min(1).max(150),

    groupName: z.string().trim().min(1).max(100),

    dataType: specificationDataTypeSchema,

    unit: z.string().trim().max(30).nullable().optional(),

    options: z.array(z.string().trim().min(1).max(100)).default([]),

    isRequired: z.boolean().default(false),

    sortOrder: z.number().int().min(0),
  })
  .superRefine((field, ctx) => {
    if (field.dataType === "SELECT" && field.options.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["options"],
        message: "SELECT fields must have at least one option",
      });
    }

    if (field.dataType !== "SELECT" && field.options.length > 0) {
      ctx.addIssue({
        code: "custom",
        path: ["options"],
        message: "Options are only allowed for SELECT fields",
      });
    }

    if (field.dataType !== "NUMBER" && field.unit != null) {
      ctx.addIssue({
        code: "custom",
        path: ["unit"],
        message: "Unit is only allowed for NUMBER fields",
      });
    }

    const normalizedOptions = field.options.map((option) =>
      option.toLowerCase(),
    );

    if (new Set(normalizedOptions).size !== normalizedOptions.length) {
      ctx.addIssue({
        code: "custom",
        path: ["options"],
        message: "Duplicate options are not allowed",
      });
    }
  });

  export type SpecificationFieldInput = z.infer<
  typeof specificationFieldSchema
>;

// ===============================
// Specification fields collection
// ===============================

export const specificationFieldsSchema = z
  .array(specificationFieldSchema)
  .min(1, "At least one specification field is required")
  .max(100, "Maximum 100 specification fields are allowed")
  .superRefine((fields, ctx) => {
    const keys = fields.map((field) => field.key.toLowerCase());

    const ids = fields
      .map((field) => field.id)
      .filter((id): id is string => id !== undefined);

    const sortOrders = fields.map((field) => field.sortOrder);

    if (new Set(keys).size !== keys.length) {
      ctx.addIssue({
        code: "custom",
        message: "Specification field keys must be unique",
      });
    }

    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({
        code: "custom",
        message: "Duplicate specification field IDs are not allowed",
      });
    }

    if (new Set(sortOrders).size !== sortOrders.length) {
      ctx.addIssue({
        code: "custom",
        message: "Specification field sort orders must be unique",
      });
    }
  });

// ===============================
// Create specification template
// ===============================

export const createSpecificationTemplateSchema = z.object({
  categoryId: z.string().trim().min(1, "Category ID is required"),
  fields: specificationFieldsSchema,
});

export type CreateSpecificationTemplateInput = z.infer<
  typeof createSpecificationTemplateSchema
>;

// ===============================
// Update specification Field
// ===============================
export const updateSpecificationFieldSchema = z
  .object({
    label: z.string().trim().min(1).max(150).optional(),

    groupName: z.string().trim().min(1).max(100).optional(),

    dataType: specificationDataTypeSchema.optional(),

    unit: z.string().trim().max(30).nullable().optional(),

    options: z.array(z.string().trim().min(1).max(100)).optional(),

    isRequired: z.boolean().optional(),

    sortOrder: z.number().int().min(0).optional(),
  })
  .strict()
  .superRefine((field, ctx) => {
    if (Object.keys(field).length === 0) {
      ctx.addIssue({
        code: "custom",
        message: "At least one field must be provided for update",
      });
    }

    if (
      field.dataType === "SELECT" &&
      field.options !== undefined &&
      field.options.length === 0
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["options"],
        message: "SELECT fields must have at least one option",
      });
    }

    if (
      field.dataType !== undefined &&
      field.dataType !== "SELECT" &&
      field.options !== undefined &&
      field.options.length > 0
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["options"],
        message: "Options are only allowed for SELECT fields",
      });
    }

    if (
      field.dataType !== undefined &&
      field.dataType !== "NUMBER" &&
      field.unit != null
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["unit"],
        message: "Unit is only allowed for NUMBER fields",
      });
    }

    if (field.options !== undefined) {
      const normalizedOptions = field.options.map((option) =>
        option.toLowerCase(),
      );

      if (new Set(normalizedOptions).size !== normalizedOptions.length) {
        ctx.addIssue({
          code: "custom",
          path: ["options"],
          message: "Duplicate options are not allowed",
        });
      }
    }
  });

export type UpdateSpecificationFieldInput = z.infer<
  typeof updateSpecificationFieldSchema
>;


// ===============================
// Update specification template
// ===============================



export const updateSpecificationTemplateSchema = z.object({
  fields: specificationFieldsSchema,
});

export type UpdateSpecificationTemplateInput = z.infer<
  typeof updateSpecificationTemplateSchema
>;

// ===============================
// Product specifications
// ===============================

export const productSpecificationSchema = z.object({
  fieldId: z.string().trim().min(1, "Field ID is required"),

  value: z.string().trim().min(1, "Specification value is required").max(2000),
});

export const productSpecificationsSchema = z
  .array(productSpecificationSchema)
  .max(100)
  .superRefine((specifications, ctx) => {
    const fieldIds = specifications.map((item) => item.fieldId);

    if (new Set(fieldIds).size !== fieldIds.length) {
      ctx.addIssue({
        code: "custom",
        message: "Duplicate specification field IDs are not allowed",
      });
    }
  });

export type ProductSpecificationInput = z.infer<
  typeof productSpecificationSchema
>;

export type ProductSpecificationsInput = z.infer<
  typeof productSpecificationsSchema
>;
