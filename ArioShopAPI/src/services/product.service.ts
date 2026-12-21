import { InventoryMovementType, Prisma } from "../generated/prisma/client";
import { prisma } from "../lib/prisma";
import type {
  CreateProductInput,
  UpdateProductInput,
  GetProductsQuery,
} from "../validators/product.validator";
import {
  ensureCategoryIsVisible,
  CategoryVisibilityError,
  getCategoryDescendantIds,
} from "../utils/category.utils";

import { validateProductSpecifications } from "./specification.service";

import { verifyImageKitFile, getImageKitClient } from "../lib/imagekit";

export class ProductServiceError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "ProductServiceError";
    this.statusCode = statusCode;
  }
}

const publicProductSelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  price: true,
  discountPercent: true,
  brand: true,
  stockQuantity: true,
  reservedQuantity: true,
} satisfies Prisma.ProductSelect;

// Get all active products

//نسخه اولیه

// export async function getProducts(query: GetProductsQuery) {
//   const {
//     search,
//     categoryId,
//     minPrice,
//     maxPrice,
//     inStock,
//     onSale,
//     minRating,
//     sortBy,
//     sortOrder,
//     page,
//     limit,
//   } = query;

//   if (
//     !Number.isInteger(page) ||
//     !Number.isInteger(limit) ||
//     page < 1 ||
//     limit < 1 ||
//     limit > 100
//   ) {
//     throw new ProductServiceError("Invalid pagination parameters", 400);
//   }

//   const skip = (page - 1) * limit;
//   let where: Prisma.ProductWhereInput = {
//     isActive: true,
//   };

//   if (search) {
//     where.OR = [
//       {
//         name: {
//           contains: search,
//           mode: "insensitive",
//         },
//       },
//       {
//         brand: {
//           contains: search,
//           mode: "insensitive",
//         },
//       },
//     ];
//   }

//   if (categoryId) {
//     const categoryIds = await getCategoryDescendantIds(categoryId);

//     where.categoryId = {
//       in: categoryIds,
//     };
//   }

//   const priceConditions: Prisma.Sql[] = [];

//   if (minPrice !== undefined) {
//     priceConditions.push(
//       Prisma.sql`
//       ("price" * (1 - "discountPercent" / 100)) >= ${minPrice}
//     `,
//     );
//   }

//   if (maxPrice !== undefined) {
//     priceConditions.push(
//       Prisma.sql`
//       ("price" * (1 - "discountPercent" / 100)) <= ${maxPrice}
//     `,
//     );
//   }

//   const stockConditions: Prisma.Sql[] = [];

//   if (inStock === true) {
//     stockConditions.push(
//       Prisma.sql`("stockQuantity" - "reservedQuantity") > 0`,
//     );
//   }

//   if (inStock === false) {
//     stockConditions.push(
//       Prisma.sql`("stockQuantity" - "reservedQuantity") <= 0`,
//     );
//   }

//   const sqlConditions = [...priceConditions, ...stockConditions];

//   if (sqlConditions.length > 0) {
//     const filteredProducts = await prisma.$queryRaw<{ id: string }[]>(
//       Prisma.sql`
//       SELECT "id"
//       FROM "Product"
//       WHERE "isActive" = true
//       AND ${Prisma.join(sqlConditions, " AND ")}
//     `,
//     );

//     where = {
//       ...where,
//       id: {
//         in: filteredProducts.map((product) => product.id),
//       },
//     };
//   }

//   if (onSale !== undefined) {
//     where.discountPercent = onSale ? { gt: 0 } : { equals: 0 };
//   }

//   const [products, total] = await prisma.$transaction([
//     prisma.product.findMany({
//       where,
//       select: publicProductSelect,
//       orderBy: {
//         createdAt: "desc",
//       },
//       skip,
//       take: limit,
//     }),

//     prisma.product.count({
//       where,
//     }),
//   ]);
//   const productIds = products.map((product) => product.id);

//   const ratingSummaries = await prisma.rating.groupBy({
//     by: ["productId"],
//     where: {
//       productId: {
//         in: productIds,
//       },
//     },
//     _avg: {
//       value: true,
//     },
//     _count: {
//       _all: true,
//     },
//   });

//   const ratingsByProductId = new Map(
//     ratingSummaries.map((summary) => [
//       summary.productId,
//       {
//         averageRating:
//           summary._avg.value === null
//             ? null
//             : Number(summary._avg.value.toFixed(2)),
//         ratingCount: summary._count._all,
//       },
//     ]),
//   );

//   return {
//     products: products.map(
//       ({ stockQuantity, reservedQuantity, ...product }) => {
//         const rating = ratingsByProductId.get(product.id);

//         return {
//           ...product,
//           effectivePrice:
//             Number(product.price) * (1 - Number(product.discountPercent) / 100),
//           inStock: stockQuantity - reservedQuantity > 0,
//           averageRating: rating?.averageRating ?? null,
//           ratingCount: rating?.ratingCount ?? 0,
//         };
//       },
//     ),
//     pagination: {
//       page,
//       limit,
//       total,
//       totalPages: Math.ceil(total / limit),
//       hasNextPage: page * limit < total,
//       hasPreviousPage: page > 1,
//     },
//   };
// }

export async function getProducts(query: GetProductsQuery) {
  const {
    search,
    categoryId,
    minPrice,
    maxPrice,
    inStock,
    onSale,
    minRating,
    sortBy,
    sortOrder,
    page,
    limit,
  } = query;

  if (
    !Number.isInteger(page) ||
    !Number.isInteger(limit) ||
    page < 1 ||
    limit < 1 ||
    limit > 100
  ) {
    throw new ProductServiceError("Invalid pagination parameters", 400);
  }

  const skip = (page - 1) * limit;

  const conditions: Prisma.Sql[] = [
    Prisma.sql`p."isActive" = true`,
    Prisma.sql`
      p."categoryId" IN (
        WITH RECURSIVE "VisibleCategory" ("id") AS (
          SELECT c."id"
          FROM "Category" c
          WHERE c."parentId" IS NULL
            AND c."isActive" = true

          UNION ALL

          SELECT child."id"
          FROM "Category" child
          INNER JOIN "VisibleCategory" parent
            ON child."parentId" = parent."id"
          WHERE child."isActive" = true
        )
        SELECT "id" FROM "VisibleCategory"
      )
    `,
  ];

  if (search) {
    conditions.push(
      Prisma.sql`
        (
          p."name" ILIKE ${`%${search}%`}
          OR p."brand" ILIKE ${`%${search}%`}
        )
      `,
    );
  }

  if (categoryId) {
    try {
      const categoryIds = await getCategoryDescendantIds(categoryId);

      conditions.push(
        Prisma.sql`p."categoryId" IN (${Prisma.join(categoryIds)})`,
      );
    } catch (error) {
      if (error instanceof CategoryVisibilityError) {
        throw new ProductServiceError("Category not found", 404);
      }

      throw error;
    }
  }

  if (minPrice !== undefined) {
    conditions.push(
      Prisma.sql`
        (p."price" * (1 - p."discountPercent" / 100)) >= ${minPrice}
      `,
    );
  }

  if (maxPrice !== undefined) {
    conditions.push(
      Prisma.sql`
        (p."price" * (1 - p."discountPercent" / 100)) <= ${maxPrice}
      `,
    );
  }

  if (inStock === true) {
    conditions.push(
      Prisma.sql`
        EXISTS (
          SELECT 1
          FROM "ProductVariant" v
          WHERE v."productId" = p."id"
            AND v."isActive" = true
            AND v."stockQuantity" > v."reservedQuantity"
        )
      `,
    );
  }

  if (inStock === false) {
    conditions.push(
      Prisma.sql`
        NOT EXISTS (
          SELECT 1
          FROM "ProductVariant" v
          WHERE v."productId" = p."id"
            AND v."isActive" = true
            AND v."stockQuantity" > v."reservedQuantity"
        )
      `,
    );
  }

  if (onSale !== undefined) {
    conditions.push(
      onSale
        ? Prisma.sql`p."discountPercent" > 0`
        : Prisma.sql`p."discountPercent" = 0`,
    );
  }

  if (minRating !== undefined) {
    conditions.push(Prisma.sql`r."averageRating" >= ${minRating}`);
  }

  let orderBy: Prisma.Sql;

  switch (sortBy) {
    case "price":
      orderBy =
        sortOrder === "asc"
          ? Prisma.sql`p."price" * (1 - p."discountPercent" / 100) ASC`
          : Prisma.sql`p."price" * (1 - p."discountPercent" / 100) DESC`;
      break;

    case "sales":
      orderBy =
        sortOrder === "asc"
          ? Prisma.sql`p."soldQuantity" ASC`
          : Prisma.sql`p."soldQuantity" DESC`;
      break;

    case "rating":
      orderBy =
        sortOrder === "asc"
          ? Prisma.sql`r."averageRating" ASC NULLS LAST`
          : Prisma.sql`r."averageRating" DESC NULLS LAST`;
      break;

    case "newest":
    default:
      orderBy = Prisma.sql`p."createdAt" DESC`;
      break;
  }

  const products = await prisma.$queryRaw<
    {
      id: string;
      name: string;
      slug: string;
      description: string;
      price: Prisma.Decimal;
      discountPercent: Prisma.Decimal;
      brand: string;
      stockQuantity: number;
      createdAt: Date;
      averageRating: number | null;
      ratingCount: number;
      primaryImageId: string | null;
      primaryImageUrl: string | null;
      primaryImageAltText: string | null;
    }[]
  >(Prisma.sql`
    SELECT
      p."id",
      p."name",
      p."slug",
      p."description",
      p."price",
      p."discountPercent",
      p."brand",

      COALESCE(variant_stock."availableStock", 0)::int AS "stockQuantity",

      p."createdAt",

      r."averageRating",
      COALESCE(r."ratingCount", 0)::int AS "ratingCount",

      primary_image."id" AS "primaryImageId",
      primary_image."url" AS "primaryImageUrl",
      primary_image."altText" AS "primaryImageAltText"

    FROM "Product" p

    LEFT JOIN (
      SELECT
        "productId",
        SUM("stockQuantity" - "reservedQuantity") AS "availableStock"
      FROM "ProductVariant"
      WHERE "isActive" = true
      GROUP BY "productId"
    ) variant_stock ON p."id" = variant_stock."productId"

    LEFT JOIN (
      SELECT
        "productId",
        AVG("value")::double precision AS "averageRating",
        COUNT(*) AS "ratingCount"
      FROM "Rating"
      GROUP BY "productId"
    ) r ON p."id" = r."productId"

    LEFT JOIN LATERAL (
      SELECT
        pi."id",
        pi."url",
        pi."altText"
      FROM "ProductImage" pi
      WHERE pi."productId" = p."id"
      ORDER BY
        pi."isPrimary" DESC,
        pi."sortOrder" ASC,
        pi."createdAt" ASC,
        pi."id" ASC
      LIMIT 1
    ) primary_image ON TRUE

    WHERE ${Prisma.join(conditions, " AND ")}

    ORDER BY ${orderBy}, p."id" ASC

    LIMIT ${limit}
    OFFSET ${skip}
  `);

  const countResult = await prisma.$queryRaw<{ total: number }[]>(
    Prisma.sql`
      SELECT COUNT(*)::int AS "total"
      FROM "Product" p

      LEFT JOIN (
        SELECT
          "productId",
          AVG("value") AS "averageRating"
        FROM "Rating"
        GROUP BY "productId"
      ) r ON p."id" = r."productId"

      WHERE ${Prisma.join(conditions, " AND ")}
    `,
  );

  const total = countResult[0].total;

  return {
    products: products.map(
      ({
        stockQuantity,
        primaryImageId,
        primaryImageUrl,
        primaryImageAltText,
        ...product
      }) => ({
        ...product,

        effectivePrice:
          Number(product.price) * (1 - Number(product.discountPercent) / 100),

        stockQuantity,

        inStock: stockQuantity > 0,

        averageRating: product.averageRating,
        ratingCount: product.ratingCount,

        primaryImage: primaryImageId
          ? {
              id: primaryImageId,
              url: primaryImageUrl,
              altText: primaryImageAltText,
            }
          : null,
      }),
    ),

    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPreviousPage: page > 1,
    },
  };
}

// Get product details by slug

export async function getProductBySlug(slug: string) {
  const product = await prisma.product.findFirst({
    where: {
      slug,
      isActive: true,
    },
    select: {
      ...publicProductSelect,

      category: {
        select: {
          id: true,
          name: true,
          slug: true,
        },
      },

      images: {
        select: {
          id: true,
          url: true,
          altText: true,
          isPrimary: true,
          sortOrder: true,
        },
        orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
      },

      variants: {
        where: {
          isActive: true,
        },
        select: {
          id: true,
          colorName: true,
          colorHex: true,
          stockQuantity: true,
          reservedQuantity: true,
          sortOrder: true,
          isActive: true,
        },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      },

      specifications: {
        select: {
          id: true,
          value: true,
          field: {
            select: {
              id: true,
              key: true,
              label: true,
              groupName: true,
              dataType: true,
              unit: true,
              options: true,
              sortOrder: true,
            },
          },
        },
      },
    },
  });

  if (!product) {
    throw new ProductServiceError("Product not found", 404);
  }

  try {
    await ensureCategoryIsVisible(product.category.id);
  } catch (error) {
    if (error instanceof CategoryVisibilityError) {
      throw new ProductServiceError("Product not found", 404);
    }

    throw error;
  }

  if (product.variants.length === 0) {
    throw new ProductServiceError("Product has no active variants", 409);
  }

  const ratingSummary = await prisma.rating.aggregate({
    where: {
      productId: product.id,
    },
    _avg: {
      value: true,
    },
    _count: {
      _all: true,
    },
  });

  const {
    stockQuantity: _legacyStockQuantity,
    reservedQuantity: _legacyReservedQuantity,
    variants,
    ...publicProduct
  } = product;

  const formattedVariants = variants.map((variant) => {
    const availableStock = variant.stockQuantity - variant.reservedQuantity;

    return {
      id: variant.id,
      colorName: variant.colorName,
      colorHex: variant.colorHex,
      sortOrder: variant.sortOrder,
      stockQuantity: variant.stockQuantity,
      reservedQuantity: variant.reservedQuantity,
      availableStock,
      inStock: availableStock > 0,
    };
  });

  const totalAvailableStock = formattedVariants.reduce(
    (total, variant) => total + variant.availableStock,
    0,
  );

  return {
    ...publicProduct,

    effectivePrice:
      Number(publicProduct.price) *
      (1 - Number(publicProduct.discountPercent) / 100),

    stockQuantity: totalAvailableStock,
    inStock: totalAvailableStock > 0,

    variants: formattedVariants,

    defaultVariantId: formattedVariants[0].id,

    averageRating: ratingSummary._avg.value
      ? Number(ratingSummary._avg.value.toFixed(2))
      : null,

    ratingCount: ratingSummary._count._all,
  };
}

// Create product

export async function createProduct(
  data: CreateProductInput,
  createdById: string,
) {
  const images = data.images ?? [];
  const variants = data.variants;

  if (images.some((image) => image.id !== undefined)) {
    throw new ProductServiceError(
      "Image IDs cannot be provided when creating a product",
      400,
    );
  }

  const verifiedImages = await Promise.all(
    images.map(async (image) => {
      if (!image.fileId) {
        throw new ProductServiceError("ImageKit file ID is required", 400);
      }

      try {
        const verified = await verifyImageKitFile(image.fileId);

        return {
          fileId: verified.fileId,
          url: verified.url,
          altText: image.altText ?? null,
          isPrimary: image.isPrimary ?? false,
          sortOrder: image.sortOrder ?? 0,
        };
      } catch {
        throw new ProductServiceError(
          "One or more images could not be verified through ImageKit",
          400,
        );
      }
    }),
  );

  if (
    verifiedImages.length > 0 &&
    !verifiedImages.some((image) => image.isPrimary)
  ) {
    verifiedImages[0].isPrimary = true;
  }

  try {
    await ensureCategoryIsVisible(data.categoryId);

    return await prisma.$transaction(async (tx) => {
      const existingProduct = await tx.product.findUnique({
        where: {
          slug: data.slug,
        },
        select: {
          id: true,
        },
      });

      if (existingProduct) {
        throw new ProductServiceError(
          "A product with this slug already exists",
          409,
        );
      }

      const specifications = data.specifications ?? [];

      let validatedSpecifications;

      try {
        validatedSpecifications = await validateProductSpecifications(
          data.categoryId,
          specifications,
          tx,
        );
      } catch (error) {
        if (error instanceof Error) {
          throw new ProductServiceError(error.message, 400);
        }

        throw error;
      }

      const product = await tx.product.create({
        data: {
          name: data.name,
          slug: data.slug,
          description: data.description,
          costPrice: data.costPrice,
          price: data.price,
          discountPercent: data.discountPercent,
          brand: data.brand,

          // Inventory is managed exclusively through variants.
          stockQuantity: 0,
          reservedQuantity: 0,

          categoryId: data.categoryId,
          isActive: data.isActive,
        },
      });

      if (validatedSpecifications.length > 0) {
        await tx.productSpecification.createMany({
          data: validatedSpecifications.map((specification) => ({
            productId: product.id,
            ...specification,
          })),
        });
      }

      const createdVariants = await Promise.all(
        variants.map((variant) =>
          tx.productVariant.create({
            data: {
              productId: product.id,
              colorName: variant.colorName,
              colorHex: variant.colorHex ?? null,
              stockQuantity: variant.stockQuantity,
              reservedQuantity: 0,
              sortOrder: variant.sortOrder,
              isActive: true,
            },
          }),
        ),
      );

      if (verifiedImages.length > 0) {
        await tx.productImage.createMany({
          data: verifiedImages.map((image) => ({
            productId: product.id,
            ...image,
          })),
        });
      }

      const movements = createdVariants
        .filter((variant) => variant.stockQuantity > 0)
        .map((variant) => ({
          productId: product.id,
          variantId: variant.id,
          type: InventoryMovementType.RESTOCK,
          quantity: variant.stockQuantity,
          stockBefore: 0,
          stockAfter: variant.stockQuantity,
          description: `Initial stock for variant: ${variant.colorName}`,
          createdById,
        }));

      if (movements.length > 0) {
        await tx.inventoryMovement.createMany({
          data: movements,
        });
      }

      return tx.product.findUniqueOrThrow({
        where: {
          id: product.id,
        },
        include: {
          variants: {
            orderBy: {
              sortOrder: "asc",
            },
            specifications: {
              include: {
                field: {
                  select: {
                    id: true,
                    key: true,
                    label: true,
                    groupName: true,
                    dataType: true,
                    unit: true,
                    options: true,
                    isRequired: true,
                    sortOrder: true,
                  },
                },
              },
            },
          },
          images: {
            orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
          },
        },
      });
    });
  } catch (error: unknown) {
    if (error instanceof CategoryVisibilityError) {
      throw new ProductServiceError(error.message, error.statusCode);
    }

    if (error instanceof ProductServiceError) {
      throw error;
    }

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new ProductServiceError(
        "A product with this slug already exists",
        409,
      );
    }

    throw error;
  }
}

// Update product

export async function updateProduct(
  productId: string,
  data: UpdateProductInput,
) {
  const { images, variants, specifications, ...productData } = data;

  try {
    const existingProduct = await prisma.product.findUnique({
      where: { id: productId },
      include: {
        images: true,
        variants: true,
      },
    });

    if (!existingProduct) {
      throw new ProductServiceError("Product not found", 404);
    }

    if (data.categoryId !== undefined) {
      await ensureCategoryIsVisible(data.categoryId);
    }

    if (data.slug) {
      const existingSlug = await prisma.product.findUnique({
        where: { slug: data.slug },
        select: { id: true },
      });

      if (existingSlug && existingSlug.id !== productId) {
        throw new ProductServiceError(
          "A product with this slug already exists",
          409,
        );
      }
    }

    // ===============================
    // Validate variants
    // ===============================

    const existingVariantsById = new Map(
      existingProduct.variants.map((variant) => [variant.id, variant]),
    );

    if (variants !== undefined) {
      const submittedIds = new Set(
        variants
          .map((variant) => variant.id)
          .filter((id): id is string => id !== undefined),
      );

      for (const id of submittedIds) {
        if (!existingVariantsById.has(id)) {
          throw new ProductServiceError(
            "A variant does not belong to this product",
            400,
          );
        }
      }

      for (const variant of variants) {
        if (variant.id !== undefined && variant.stockQuantity !== undefined) {
          throw new ProductServiceError(
            "Existing variant stock must be changed through inventory management",
            400,
          );
        }

        if (variant.id === undefined && variant.stockQuantity === undefined) {
          throw new ProductServiceError(
            "Initial stock quantity is required for new variants",
            400,
          );
        }

        const existingVariant = variant.id
          ? existingVariantsById.get(variant.id)
          : undefined;

        if (
          existingVariant &&
          variant.isActive === false &&
          existingVariant.isActive &&
          existingVariant.reservedQuantity > 0
        ) {
          throw new ProductServiceError(
            `Variant "${existingVariant.colorName}" has reserved stock and cannot be deactivated`,
            409,
          );
        }
      }

      const finalVariantNames = existingProduct.variants.map(
        (existingVariant) => {
          const submittedVariant = variants.find(
            (variant) => variant.id === existingVariant.id,
          );

          return (
            submittedVariant?.colorName ?? existingVariant.colorName
          ).toLowerCase();
        },
      );

      for (const variant of variants) {
        if (variant.id === undefined) {
          finalVariantNames.push(variant.colorName.toLowerCase());
        }
      }

      if (new Set(finalVariantNames).size !== finalVariantNames.length) {
        throw new ProductServiceError(
          "A variant with this name already exists",
          409,
        );
      }
    }

    // ===============================
    // Prepare images
    // ===============================

    let verifiedImages:
      | {
          id?: string;
          fileId: string;
          url: string;
          altText: string | null;
          isPrimary: boolean;
          sortOrder: number;
        }[]
      | undefined;

    let filesToDelete: string[] = [];

    if (images !== undefined) {
      const existingImagesById = new Map(
        existingProduct.images.map((image) => [image.id, image]),
      );

      for (const image of images) {
        if (image.id && !existingImagesById.has(image.id)) {
          throw new ProductServiceError(
            "An image does not belong to this product",
            400,
          );
        }
      }

      verifiedImages = await Promise.all(
        images.map(async (image, index) => {
          const existingImage = image.id
            ? existingImagesById.get(image.id)
            : undefined;

          if (existingImage) {
            const replacingFile =
              image.fileId !== undefined &&
              image.fileId !== existingImage.fileId;

            if (!replacingFile) {
              return {
                id: existingImage.id,
                fileId: existingImage.fileId,
                url: existingImage.url,
                altText:
                  image.altText !== undefined
                    ? image.altText
                    : existingImage.altText,
                isPrimary: image.isPrimary ?? existingImage.isPrimary,
                sortOrder: image.sortOrder ?? existingImage.sortOrder,
              };
            }
          }

          if (!image.fileId) {
            throw new ProductServiceError(
              "ImageKit file ID is required for a new or replaced image",
              400,
            );
          }

          try {
            const verified = await verifyImageKitFile(image.fileId);

            return {
              id: existingImage?.id,
              fileId: verified.fileId,
              url: verified.url,
              altText: image.altText ?? null,
              isPrimary: image.isPrimary ?? false,
              sortOrder: image.sortOrder ?? index,
            };
          } catch {
            throw new ProductServiceError(
              "One or more images could not be verified through ImageKit",
              400,
            );
          }
        }),
      );

      if (
        verifiedImages.length > 0 &&
        !verifiedImages.some((image) => image.isPrimary)
      ) {
        verifiedImages[0].isPrimary = true;
      }

      const retainedImageIds = new Set(
        verifiedImages
          .map((image) => image.id)
          .filter((id): id is string => id !== undefined),
      );

      const removedImages = existingProduct.images.filter(
        (image) => !retainedImageIds.has(image.id),
      );

      const replacedImages = verifiedImages
        .filter((image) => image.id !== undefined)
        .map((image) => {
          const oldImage = existingImagesById.get(image.id!);

          return oldImage && oldImage.fileId !== image.fileId
            ? oldImage
            : undefined;
        })
        .filter((image) => image !== undefined);

      filesToDelete = [...removedImages, ...replacedImages].map(
        (image) => image.fileId,
      );
    }

    // ===============================
    // Database transaction
    // ===============================

    const updatedProduct = await prisma.$transaction(async (tx) => {
      // Manage product specifications.
      const shouldUpdateSpecifications =
        specifications !== undefined || data.categoryId !== undefined;

      if (shouldUpdateSpecifications) {
        const targetCategoryId = data.categoryId ?? existingProduct.categoryId;

        let validatedSpecifications;

        try {
          validatedSpecifications = await validateProductSpecifications(
            targetCategoryId,
            specifications ?? [],
            tx,
          );
        } catch (error) {
          if (error instanceof Error) {
            throw new ProductServiceError(error.message, 400);
          }

          throw error;
        }

        await tx.productSpecification.deleteMany({
          where: {
            productId,
          },
        });

        if (validatedSpecifications.length > 0) {
          await tx.productSpecification.createMany({
            data: validatedSpecifications.map((specification) => ({
              productId,
              ...specification,
            })),
          });
        }
      }

      // Update product information.
      if (Object.keys(productData).length > 0) {
        await tx.product.update({
          where: { id: productId },
          data: productData as Prisma.ProductUncheckedUpdateInput,
        });
      }

      // Manage variants.
      if (variants !== undefined) {
        for (const variant of variants) {
          if (variant.id) {
            const updateData: Prisma.ProductVariantUncheckedUpdateInput = {
              colorName: variant.colorName,
              sortOrder: variant.sortOrder,
            };

            if (variant.colorHex !== undefined) {
              updateData.colorHex = variant.colorHex;
            }

            if (variant.isActive !== undefined) {
              updateData.isActive = variant.isActive;
            }

            await tx.productVariant.update({
              where: {
                id: variant.id,
              },
              data: updateData,
            });
          } else {
            await tx.productVariant.create({
              data: {
                productId,
                colorName: variant.colorName,
                colorHex: variant.colorHex ?? null,
                stockQuantity: variant.stockQuantity!,
                reservedQuantity: 0,
                sortOrder: variant.sortOrder,
                isActive: variant.isActive ?? true,
              },
            });
          }
        }
      }

      // Manage images only when supplied.
      if (verifiedImages !== undefined) {
        const retainedImageIds = verifiedImages
          .map((image) => image.id)
          .filter((id): id is string => id !== undefined);

        await tx.productImage.deleteMany({
          where: {
            productId,
            id: {
              notIn: retainedImageIds,
            },
          },
        });

        for (const image of verifiedImages) {
          const imageData = {
            fileId: image.fileId,
            url: image.url,
            altText: image.altText,
            isPrimary: image.isPrimary,
            sortOrder: image.sortOrder,
          };

          if (image.id) {
            await tx.productImage.update({
              where: {
                id: image.id,
              },
              data: imageData,
            });
          } else {
            await tx.productImage.create({
              data: {
                productId,
                ...imageData,
              },
            });
          }
        }
      }

      return tx.product.findUniqueOrThrow({
        where: { id: productId },
        include: {
          images: {
            orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
          },
          variants: {
            orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
          },
          specifications: {
            include: {
              field: {
                select: {
                  id: true,
                  key: true,
                  label: true,
                  groupName: true,
                  dataType: true,
                  unit: true,
                  options: true,
                  isRequired: true,
                  sortOrder: true,
                },
              },
            },
          },
        },
      });
    });

    // Delete removed/replaced ImageKit files only after DB commit.
    for (const fileId of filesToDelete) {
      try {
        await getImageKitClient().files.delete(fileId);
      } catch (error) {
        console.error(`Failed to delete ImageKit file ${fileId}:`, error);
      }
    }

    return updatedProduct;
  } catch (error: unknown) {
    if (error instanceof CategoryVisibilityError) {
      throw new ProductServiceError(error.message, error.statusCode);
    }

    if (error instanceof ProductServiceError) {
      throw error;
    }

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new ProductServiceError(
        "A product, slug or variant with these details already exists",
        409,
      );
    }

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      throw new ProductServiceError("Product or related record not found", 404);
    }

    throw error;
  }
}

// Deactivate product
export async function deactivateProduct(productId: string) {
  const product = await prisma.product.findUnique({
    where: {
      id: productId,
    },
    select: {
      id: true,
      isActive: true,
    },
  });

  if (!product) {
    throw new ProductServiceError("Product not found", 404);
  }

  if (!product.isActive) {
    throw new ProductServiceError("Product is already inactive", 400);
  }

  return prisma.product.update({
    where: {
      id: productId,
    },
    data: {
      isActive: false,
    },
  });
}

// Activate product
export async function activateProduct(productId: string) {
  const product = await prisma.product.findUnique({
    where: {
      id: productId,
    },
  });

  if (!product) {
    throw new ProductServiceError("Product not found", 404);
  }

  if (product.isActive) {
    throw new ProductServiceError("Product is already active", 400);
  }

  return prisma.product.update({
    where: {
      id: productId,
    },
    data: {
      isActive: true,
    },
  });
}
