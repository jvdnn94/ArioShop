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
        (p."stockQuantity" - p."reservedQuantity") > 0
      `,
    );
  }

  if (inStock === false) {
    conditions.push(
      Prisma.sql`
        (p."stockQuantity" - p."reservedQuantity") <= 0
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
    conditions.push(
      Prisma.sql`r."averageRating" >= ${minRating}`,
    );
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
      reservedQuantity: number;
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
      p."stockQuantity",
      p."reservedQuantity",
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
        reservedQuantity,
        primaryImageId,
        primaryImageUrl,
        primaryImageAltText,
        ...product
      }) => ({
        ...product,

        effectivePrice:
          Number(product.price) *
          (1 - Number(product.discountPercent) / 100),

        inStock: stockQuantity - reservedQuantity > 0,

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

  const { stockQuantity, reservedQuantity, ...publicProduct } = product;

  return {
    ...publicProduct,

    effectivePrice:
      Number(publicProduct.price) *
      (1 - Number(publicProduct.discountPercent) / 100),

    inStock: stockQuantity - reservedQuantity > 0,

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

  // Image IDs are not valid when creating a new product.
  if (images.some((image) => image.id !== undefined)) {
    throw new ProductServiceError(
      "Image IDs cannot be provided when creating a product",
      400,
    );
  }

  // Verify uploaded files through ImageKit.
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

  // If no image is explicitly primary, make the first one primary.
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

      const product = await tx.product.create({
        data: {
          name: data.name,
          slug: data.slug,
          description: data.description,
          costPrice: data.costPrice,
          price: data.price,
          discountPercent: data.discountPercent,
          brand: data.brand,
          stockQuantity: data.stockQuantity,
          categoryId: data.categoryId,
          isActive: data.isActive,
        },
      });

      if (verifiedImages.length > 0) {
        await tx.productImage.createMany({
          data: verifiedImages.map((image) => ({
            productId: product.id,
            ...image,
          })),
        });
      }

      if (data.stockQuantity > 0) {
        await tx.inventoryMovement.create({
          data: {
            productId: product.id,
            type: InventoryMovementType.RESTOCK,
            quantity: data.stockQuantity,
            stockBefore: 0,
            stockAfter: data.stockQuantity,
            description: "Initial product stock",
            createdById,
          },
        });
      }

      return tx.product.findUniqueOrThrow({
        where: {
          id: product.id,
        },
        include: {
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
  const { images: _images, ...productData } = data;
  const images = data.images;

  try {
    const existingProduct = await prisma.product.findUnique({
      where: { id: productId },
      include: {
        images: true,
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

    // If images is omitted, leave existing images unchanged.
    if (images !== undefined) {
      const existingImagesById = new Map(
        existingProduct.images.map((image) => [image.id, image]),
      );

      // Ensure every supplied image ID belongs to this product.
      for (const image of images) {
        if (image.id && !existingImagesById.has(image.id)) {
          throw new ProductServiceError(
            "An image does not belong to this product",
            400,
          );
        }
      }

      const verifiedImages = await Promise.all(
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

      const filesToDelete = [...removedImages, ...replacedImages].map(
        (image) => image.fileId,
      );

      const { images: _images, ...productData } = data;

      const updatedProduct = await prisma.$transaction(async (tx) => {
        await tx.product.update({
          where: { id: productId },
          data: productData as Prisma.ProductUncheckedUpdateInput,
        });

        await tx.productImage.deleteMany({
          where: {
            productId,
            id: {
              notIn: [...retainedImageIds],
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
              where: { id: image.id },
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

        return tx.product.findUniqueOrThrow({
          where: { id: productId },
          include: {
            images: {
              orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
            },
          },
        });
      });

      // Delete removed/replaced files only after DB transaction succeeds.
      for (const fileId of filesToDelete) {
        try {
          await getImageKitClient().files.delete(fileId);
        } catch (error) {
          console.error(`Failed to delete ImageKit file ${fileId}:`, error);
        }
      }

      return updatedProduct;
    }

    // No images field: update product fields only.
    return await prisma.product.update({
      where: { id: productId },
      data: productData as Prisma.ProductUncheckedUpdateInput,
      include: {
        images: {
          orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
        },
      },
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

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      throw new ProductServiceError("Product not found", 404);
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
