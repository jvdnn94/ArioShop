import { z } from "zod";

// ===============================
// Product images
// ===============================

export const productImageSchema = z
  .object({
    id: z.string().trim().min(1).optional(),

    fileId: z.string().trim().min(1).max(255).optional(),

    altText: z.string().trim().max(200).nullable().optional(),

    isPrimary: z.boolean().optional(),

    sortOrder: z.number().int().min(0).optional(),
  })
  .refine(
    (image) => image.id !== undefined || image.fileId !== undefined,
    {
      message: "Either image ID or ImageKit file ID is required",
    },
  );

export const productImagesSchema = z
  .array(productImageSchema)
  .max(10, "A product cannot have more than 10 images")
  .superRefine((images, ctx) => {
    const primaryCount = images.filter(
      (image) => image.isPrimary === true,
    ).length;

    if (primaryCount > 1) {
      ctx.addIssue({
        code: "custom",
        message: "Only one image can be primary",
      });
    }

    const ids = images
      .map((image) => image.id)
      .filter((id): id is string => id !== undefined);

    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({
        code: "custom",
        message: "Duplicate image IDs are not allowed",
      });
    }

    const fileIds = images
      .map((image) => image.fileId)
      .filter((id): id is string => id !== undefined);

    if (new Set(fileIds).size !== fileIds.length) {
      ctx.addIssue({
        code: "custom",
        message: "Duplicate ImageKit file IDs are not allowed",
      });
    }
  });


// ===============================
// Create product
// ===============================

export const createProductSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Product name must be at least 2 characters")
    .max(150, "Product name must not exceed 150 characters"),

  slug: z
    .string()
    .trim()
    .min(2, "Slug must be at least 2 characters")
    .max(180, "Slug must not exceed 180 characters")
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Slug must contain only lowercase letters, numbers and hyphens",
    ),

  description: z
    .string()
    .trim()
    .min(10, "Description must be at least 10 characters"),

  price: z
    .string()
    .regex(
      /^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/,
      "Price must be a valid amount with up to 2 decimal places",
    )
    .refine((value) => Number(value) > 0, "Price must be greater than zero"),

  costPrice: z
    .string()
    .regex(
      /^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/,
      "Cost price must be a valid amount with up to 2 decimal places",
    )
    .refine(
      (value) => Number(value) > 0,
      "Cost price must be greater than zero",
    ),

  discountPercent: z
    .string()
    .regex(
      /^(?:0|[1-9]\d{0,2})(?:\.\d{1,2})?$/,
      "Discount must be a valid percentage with up to 2 decimal places",
    )
    .refine((value) => Number(value) <= 100, "Discount cannot exceed 100")
    .default("0.00"),

  brand: z
    .string()
    .trim()
    .min(1, "Brand is required")
    .max(100, "Brand must not exceed 100 characters"),

  stockQuantity: z
    .number()
    .int("Stock quantity must be an integer")
    .min(0, "Stock quantity cannot be negative"),

  categoryId: z.string().min(1, "Category is required"),
  images: productImagesSchema.optional(),

  isActive: z.boolean().default(true),
});

export type CreateProductInput = z.infer<typeof createProductSchema>;

// ===============================
// Update product
// ===============================

export const updateProductSchema = createProductSchema
  .omit({
    stockQuantity: true,
  })
  .partial()
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field must be provided",
  );

export type UpdateProductInput = z.infer<typeof updateProductSchema>;

// ===============================
// Get products query
// ===============================

const queryBooleanSchema = z
  .enum(["true", "false"])
  .transform((value) => value === "true");

const priceQuerySchema = z
  .string()
  .regex(
    /^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/,
    "Price must be a valid amount with up to 2 decimal places",
  );

export const getProductsQuerySchema = z
  .object({
    // Search
    search: z.string().trim().min(1).max(100).optional(),

    // Category
    categoryId: z.string().trim().min(1).optional(),

    // Price range
    minPrice: priceQuerySchema.optional(),
    maxPrice: priceQuerySchema.optional(),

    // Filters
    inStock: queryBooleanSchema.optional(),
    onSale: queryBooleanSchema.optional(),

    // Rating
    minRating: z.coerce.number().min(1).max(5).optional(),

    // Sorting
    sortBy: z.enum(["newest", "price", "sales", "rating"]).default("newest"),

    sortOrder: z.enum(["asc", "desc"]).default("desc"),

    // Pagination
    page: z.coerce.number().int().min(1).default(1),

    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .superRefine((data, ctx) => {
    if (
      data.minPrice !== undefined &&
      data.maxPrice !== undefined &&
      Number(data.minPrice) > Number(data.maxPrice)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["maxPrice"],
        message: "Maximum price must be greater than or equal to minimum price",
      });
    }
  });

export type GetProductsQuery = z.infer<typeof getProductsQuerySchema>;
