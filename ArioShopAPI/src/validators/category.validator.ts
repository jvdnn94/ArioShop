
import { z } from 'zod';

// اعتبارسنجی اطلاعات لازم برای ایجاد دسته‌بندی
export const createCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Category name must be at least 2 characters')
    .max(100, 'Category name cannot exceed 100 characters'),

  slug: z
    .string()
    .trim()
    .min(2, 'Slug must be at least 2 characters')
    .max(120, 'Slug cannot exceed 120 characters')
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      'Slug must contain lowercase English letters, numbers, and hyphens only',
    ),

  parentId: z
    .string()
    .trim()
    .nullable()
    .optional(),
});

// اعتبارسنجی اطلاعات ویرایش دسته‌بندی
export const updateCategorySchema = createCategorySchema
  .partial()
  .refine(
    (data) => Object.keys(data).length > 0,
    'At least one field must be provided',
  );

// استخراج TypeScript Type ها از Schema
export type CreateCategoryInput = z.infer<
  typeof createCategorySchema
>;

export type UpdateCategoryInput = z.infer<
  typeof updateCategorySchema
>;

export const categoryProductsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type CategoryProductsQuery = z.infer<
  typeof categoryProductsQuerySchema
>;
