
import { z } from "zod";

export const BANNER_PLACEMENTS = [
  "HOME_HERO",
  "HOME_PROMOTION",
  "CATEGORY",
] as const;

const placementSchema = z.enum(BANNER_PLACEMENTS);

const nullableOptionalString = (max: number) =>
  z.string().trim().max(max).nullable().optional();

const dateSchema = z.iso.datetime({ offset: true }).nullable().optional();

const linkSchema = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => {
    if (value.startsWith("/") && !value.startsWith("//")) {
      return true;
    }

    try {
      return new URL(value).protocol === "https:";
    } catch {
      return false;
    }
  }, "Link must be a relative path or a valid HTTPS URL")
  .nullable()
  .optional();

const bannerFields = {
  title: nullableOptionalString(150),
  description: nullableOptionalString(500),

  desktopImageFileId: z.string().trim().min(1).optional(),
  mobileImageFileId: z.string().trim().min(1).nullable().optional(),

  altText: nullableOptionalString(250),
  buttonText: nullableOptionalString(60),
  link: linkSchema,

  placement: placementSchema.optional(),
  categoryId: z.string().trim().min(1).nullable().optional(),

  sortOrder: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),

  startAt: dateSchema,
  endAt: dateSchema,
};

function validateBannerRules(
  data: {
    placement?: (typeof BANNER_PLACEMENTS)[number];
    categoryId?: string | null;
    startAt?: string | null;
    endAt?: string | null;
  },
  ctx: z.RefinementCtx
) {
  if (
    data.placement === "CATEGORY" &&
    !data.categoryId
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["categoryId"],
      message: "Category ID is required for CATEGORY placement",
    });
  }

  if (
    data.placement &&
    data.placement !== "CATEGORY" &&
    data.categoryId
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["categoryId"],
      message: "Category ID is only allowed for CATEGORY placement",
    });
  }

  if (
    data.startAt &&
    data.endAt &&
    new Date(data.endAt) <= new Date(data.startAt)
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["endAt"],
      message: "End date must be later than start date",
    });
  }
}

export const createBannerSchema = z
  .object({
    ...bannerFields,
    desktopImageFileId: z.string().trim().min(1),
    placement: placementSchema,
  })
  .strict()
  .superRefine(validateBannerRules);

export const updateBannerSchema = z
  .object(bannerFields)
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field must be provided"
  )
  .superRefine(validateBannerRules);

export const publicBannerQuerySchema = z
  .object({
    placement: placementSchema,
    categoryId: z.string().trim().min(1).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.placement === "CATEGORY" && !data.categoryId) {
      ctx.addIssue({
        code: "custom",
        path: ["categoryId"],
        message: "Category ID is required",
      });
    }

    if (data.placement !== "CATEGORY" && data.categoryId) {
      ctx.addIssue({
        code: "custom",
        path: ["categoryId"],
        message: "Category ID is not allowed for this placement",
      });
    }
  });

export const reorderBannersSchema = z
  .object({
    items: z
      .array(
        z.object({
          id: z.string().trim().min(1),
          sortOrder: z.number().int().min(0),
        }).strict()
      )
      .min(1)
      .max(100),
  })
  .strict()
  .superRefine((data, ctx) => {
    const ids = data.items.map((item) => item.id);
    const orders = data.items.map((item) => item.sortOrder);

    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({
        code: "custom",
        path: ["items"],
        message: "Duplicate banner IDs are not allowed",
      });
    }

    if (new Set(orders).size !== orders.length) {
      ctx.addIssue({
        code: "custom",
        path: ["items"],
        message: "Duplicate sort orders are not allowed",
      });
    }
  });

  export const adminBannerQuerySchema = z.object({
  placement: placementSchema.optional(),
  isActive: z.coerce.boolean().optional(),
  categoryId: z.string().trim().min(1).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
}).strict();

export type AdminBannerFilters = z.infer<
  typeof adminBannerQuerySchema
>;

export type CreateBannerInput = z.infer<typeof createBannerSchema>;
export type UpdateBannerInput = z.infer<typeof updateBannerSchema>;
export type PublicBannerQuery = z.infer<typeof publicBannerQuerySchema>;
export type ReorderBannersInput = z.infer<typeof reorderBannersSchema>;
