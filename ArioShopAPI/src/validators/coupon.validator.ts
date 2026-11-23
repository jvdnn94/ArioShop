import { z } from "zod";

export const createCouponSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3)
    .max(50)
    .transform((value) => value.toUpperCase()),

  discountPercent: z.number().gt(0).max(100),

  minOrderAmount: z.number().nonnegative().optional(),

  maxDiscountAmount: z.number().positive().nullable().optional(),

  usageLimit: z.number().int().positive().nullable().optional(),

  validityDays: z.number().int().positive(),

  startsAt: z.string().datetime({ offset: true }).optional(),

  isActive: z.boolean().optional(),
});

export const updateCouponSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(3)
      .max(50)
      .transform((value) => value.toUpperCase())
      .optional(),

    discountPercent: z.number().gt(0).max(100).optional(),

    minOrderAmount: z.number().nonnegative().optional(),

    maxDiscountAmount: z.number().positive().nullable().optional(),

    usageLimit: z.number().int().positive().nullable().optional(),

    validityDays: z.number().int().positive().optional(),

    startsAt: z.string().datetime({ offset: true }).optional(),

    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });

export const couponQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),

  limit: z.coerce.number().int().positive().max(100).default(10),

  isActive: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
});

export const applyCartCouponSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3)
    .max(50)
    .transform((value) => value.toUpperCase()),
});

export type ApplyCartCouponInput = z.infer<typeof applyCartCouponSchema>;

export type CouponQueryInput = z.infer<typeof couponQuerySchema>;

export type CreateCouponInput = z.infer<typeof createCouponSchema>;

export type UpdateCouponInput = z.infer<typeof updateCouponSchema>;
