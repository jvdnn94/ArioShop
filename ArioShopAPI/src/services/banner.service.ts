import { Prisma } from "../generated/prisma/client";
import { prisma } from "../lib/prisma";
import {
  getImageKitClient,
  verifyImageKitFile,
} from "../lib/imagekit";
import { BANNER_PLACEMENTS } from "../validators/banner.validator";
import {
  ensureCategoryIsVisible,
  CategoryVisibilityError,
} from "../utils/category.utils";
import type {
  CreateBannerInput,
  UpdateBannerInput,
  PublicBannerQuery,
  ReorderBannersInput,
} from "../validators/banner.validator";

export class BannerServiceError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "BannerServiceError";
    this.statusCode = statusCode;
  }
}

const MAX_BANNER_IMAGE_SIZE = 5 * 1024 * 1024;

const ALLOWED_BANNER_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

type BannerPlacement = (typeof BANNER_PLACEMENTS)[number];

type VerifiedBannerImage = {
  fileId: string;
  url: string;
};

export type AdminBannerFilters = {
  placement?: BannerPlacement;
  isActive?: boolean;
  categoryId?: string;
  page?: number;
  limit?: number;
};

// Validate the effective banner publishing window.
function validateDateRange(
  startAt: Date | null,
  endAt: Date | null,
): void {
  if (startAt && endAt && endAt <= startAt) {
    throw new BannerServiceError(
      "Banner end date must be after start date",
      400,
    );
  }
}

// Verify an uploaded image through ImageKit.
async function verifyBannerImage(
  fileId: string,
): Promise<VerifiedBannerImage> {
  let image;

  try {
    image = await verifyImageKitFile(fileId);
  } catch {
    throw new BannerServiceError(
      "One or more banner images could not be verified through ImageKit",
      400,
    );
  }

  if (
    !ALLOWED_BANNER_MIME_TYPES.includes(
      image.mime as (typeof ALLOWED_BANNER_MIME_TYPES)[number],
    )
  ) {
    throw new BannerServiceError(
      "Banner images must be JPEG, PNG, or WebP",
      400,
    );
  }

  if (image.size > MAX_BANNER_IMAGE_SIZE) {
    throw new BannerServiceError(
      "Banner images must not exceed 5 MB",
      400,
    );
  }

  return {
    fileId: image.fileId,
    url: image.url,
  };
}

// Prevent an ImageKit file from being assigned to multiple banners.
async function ensureImageIsAvailable(
  fileIds: string[],
  excludeBannerId?: string,
): Promise<void> {
  const uniqueFileIds = [...new Set(fileIds)];

  if (uniqueFileIds.length !== fileIds.length) {
    throw new BannerServiceError(
      "Desktop and mobile images must be different files",
      400,
    );
  }

  const existingBanner = await prisma.banner.findFirst({
    where: {
      ...(excludeBannerId
        ? {
            id: {
              not: excludeBannerId,
            },
          }
        : {}),
      OR: [
        {
          desktopImageFileId: {
            in: uniqueFileIds,
          },
        },
        {
          mobileImageFileId: {
            in: uniqueFileIds,
          },
        },
      ],
    },
    select: {
      id: true,
    },
  });

  if (existingBanner) {
    throw new BannerServiceError(
      "One or more images are already assigned to another banner",
      409,
    );
  }
}

// Ensure a category exists without requiring it to be active.
async function ensureCategoryExists(categoryId: string): Promise<void> {
  const category = await prisma.category.findUnique({
    where: {
      id: categoryId,
    },
    select: {
      id: true,
    },
  });

  if (!category) {
    throw new BannerServiceError("Category not found", 404);
  }
}

// Validate the final placement/category combination.
async function validateCategoryPlacement(
  placement: BannerPlacement,
  categoryId: string | null | undefined,
): Promise<void> {
  if (placement === "CATEGORY") {
    if (!categoryId) {
      throw new BannerServiceError(
        "Category ID is required for CATEGORY placement",
        400,
      );
    }

    await ensureCategoryExists(categoryId);
    return;
  }

  if (categoryId) {
    throw new BannerServiceError(
      "Category ID is only allowed for CATEGORY placement",
      400,
    );
  }
}

// Delete ImageKit files only when no banner references them.
async function cleanupBannerImages(fileIds: string[]): Promise<void> {
  const uniqueFileIds = [...new Set(fileIds)];

  for (const fileId of uniqueFileIds) {
    try {
      const remainingReference = await prisma.banner.findFirst({
        where: {
          OR: [
            {
              desktopImageFileId: fileId,
            },
            {
              mobileImageFileId: fileId,
            },
          ],
        },
        select: {
          id: true,
        },
      });

      if (remainingReference) {
        continue;
      }

      await getImageKitClient().files.delete(fileId);
    } catch (error) {
      console.error(
        `Failed to clean up Banner ImageKit file ${fileId}:`,
        error,
      );
    }
  }
}

// Get active banners for public display.
export async function getActiveBanners(
  query: PublicBannerQuery,
) {
  const now = new Date();

  if (query.placement === "CATEGORY") {
    if (!query.categoryId) {
      throw new BannerServiceError(
        "Category ID is required for CATEGORY placement",
        400,
      );
    }

    try {
      await ensureCategoryIsVisible(query.categoryId);
    } catch (error) {
      if (error instanceof CategoryVisibilityError) {
        return [];
      }

      throw error;
    }
  }

  return prisma.banner.findMany({
    where: {
      placement: query.placement,
      isActive: true,

      ...(query.placement === "CATEGORY"
        ? {
            categoryId: query.categoryId,
            category: {
              isActive: true,
            },
          }
        : {}),

      AND: [
        {
          OR: [
            {
              startAt: null,
            },
            {
              startAt: {
                lte: now,
              },
            },
          ],
        },
        {
          OR: [
            {
              endAt: null,
            },
            {
              endAt: {
                gte: now,
              },
            },
          ],
        },
      ],
    },

    select: {
      id: true,
      title: true,
      description: true,
      desktopImageUrl: true,
      mobileImageUrl: true,
      altText: true,
      buttonText: true,
      link: true,
      placement: true,
      sortOrder: true,
    },

    orderBy: [
      {
        sortOrder: "asc",
      },
      {
        createdAt: "asc",
      },
      {
        id: "asc",
      },
    ],
  });
}

// Get all banners for admin management.
export async function getAdminBanners(
  filters: AdminBannerFilters = {},
) {
  const page = filters.page ?? 1;
  const limit = filters.limit ?? 20;

  if (
    !Number.isInteger(page) ||
    !Number.isInteger(limit) ||
    page < 1 ||
    limit < 1 ||
    limit > 100
  ) {
    throw new BannerServiceError(
      "Invalid pagination parameters",
      400,
    );
  }

  const where: Prisma.BannerWhereInput = {
    ...(filters.placement !== undefined
      ? {
          placement: filters.placement,
        }
      : {}),
    ...(filters.isActive !== undefined
      ? {
          isActive: filters.isActive,
        }
      : {}),
    ...(filters.categoryId !== undefined
      ? {
          categoryId: filters.categoryId,
        }
      : {}),
  };

  const [banners, total] = await prisma.$transaction([
    prisma.banner.findMany({
      where,
      include: {
        category: {
          select: {
            id: true,
            name: true,
            slug: true,
            isActive: true,
          },
        },
      },
      orderBy: [
        {
          placement: "asc",
        },
        {
          sortOrder: "asc",
        },
        {
          createdAt: "asc",
        },
        {
          id: "asc",
        },
      ],
      skip: (page - 1) * limit,
      take: limit,
    }),

    prisma.banner.count({
      where,
    }),
  ]);

  return {
    banners,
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

// Get a single banner for admin management.
export async function getBannerById(bannerId: string) {
  const banner = await prisma.banner.findUnique({
    where: {
      id: bannerId,
    },
    include: {
      category: {
        select: {
          id: true,
          name: true,
          slug: true,
          isActive: true,
        },
      },
    },
  });

  if (!banner) {
    throw new BannerServiceError("Banner not found", 404);
  }

  return banner;
}

// Create a new banner.
export async function createBanner(data: CreateBannerInput) {
  const desktopImage = await verifyBannerImage(
    data.desktopImageFileId,
  );

  const mobileImage = data.mobileImageFileId
    ? await verifyBannerImage(data.mobileImageFileId)
    : null;

  const fileIds = [
    desktopImage.fileId,
    ...(mobileImage ? [mobileImage.fileId] : []),
  ];

  await ensureImageIsAvailable(fileIds);

  await validateCategoryPlacement(
    data.placement,
    data.categoryId,
  );

  const startAt = data.startAt ? new Date(data.startAt) : null;
  const endAt = data.endAt ? new Date(data.endAt) : null;

  validateDateRange(startAt, endAt);

  return prisma.banner.create({
    data: {
      title: data.title,
      description: data.description,

      desktopImageUrl: desktopImage.url,
      desktopImageFileId: desktopImage.fileId,

      mobileImageUrl: mobileImage?.url ?? null,
      mobileImageFileId: mobileImage?.fileId ?? null,

      altText: data.altText,
      buttonText: data.buttonText,
      link: data.link,

      placement: data.placement,
      categoryId: data.categoryId ?? null,

      sortOrder: data.sortOrder ?? 0,
      isActive: data.isActive ?? true,

      startAt,
      endAt,
    },
    include: {
      category: {
        select: {
          id: true,
          name: true,
          slug: true,
          isActive: true,
        },
      },
    },
  });
}

// Update an existing banner.
export async function updateBanner(
  bannerId: string,
  data: UpdateBannerInput,
) {
  const existingBanner = await prisma.banner.findUnique({
    where: {
      id: bannerId,
    },
  });

  if (!existingBanner) {
    throw new BannerServiceError("Banner not found", 404);
  }

  const finalPlacement = data.placement ?? existingBanner.placement;
  const finalCategoryId =
    data.categoryId !== undefined
      ? data.categoryId
      : existingBanner.categoryId;

  if (
    !BANNER_PLACEMENTS.includes(
      finalPlacement as BannerPlacement,
    )
  ) {
    throw new BannerServiceError("Invalid banner placement", 400);
  }

  await validateCategoryPlacement(
    finalPlacement as BannerPlacement,
    finalCategoryId,
  );

  const finalStartAt =
    data.startAt !== undefined
      ? data.startAt
        ? new Date(data.startAt)
        : null
      : existingBanner.startAt;

  const finalEndAt =
    data.endAt !== undefined
      ? data.endAt
        ? new Date(data.endAt)
        : null
      : existingBanner.endAt;

  validateDateRange(finalStartAt, finalEndAt);

  const replacingDesktop =
    data.desktopImageFileId !== undefined &&
    data.desktopImageFileId !== existingBanner.desktopImageFileId;

  const replacingMobile =
    data.mobileImageFileId !== undefined &&
    data.mobileImageFileId !== existingBanner.mobileImageFileId;

  const desktopImage = replacingDesktop
    ? await verifyBannerImage(data.desktopImageFileId!)
    : null;

  const mobileImage =
    replacingMobile && data.mobileImageFileId
      ? await verifyBannerImage(data.mobileImageFileId)
      : null;

  const finalDesktopFileId =
    desktopImage?.fileId ?? existingBanner.desktopImageFileId;

  const finalMobileFileId =
    data.mobileImageFileId === null
      ? null
      : mobileImage?.fileId ?? existingBanner.mobileImageFileId;

  const finalFileIds = [
    finalDesktopFileId,
    ...(finalMobileFileId ? [finalMobileFileId] : []),
  ];

  await ensureImageIsAvailable(finalFileIds, bannerId);

  const updateData: Prisma.BannerUncheckedUpdateInput = {
    ...(data.title !== undefined
      ? {
          title: data.title,
        }
      : {}),
    ...(data.description !== undefined
      ? {
          description: data.description,
        }
      : {}),
    ...(data.altText !== undefined
      ? {
          altText: data.altText,
        }
      : {}),
    ...(data.buttonText !== undefined
      ? {
          buttonText: data.buttonText,
        }
      : {}),
    ...(data.link !== undefined
      ? {
          link: data.link,
        }
      : {}),
    ...(data.placement !== undefined
      ? {
          placement: data.placement,
        }
      : {}),
    ...(data.categoryId !== undefined
      ? {
          categoryId: data.categoryId,
        }
      : {}),
    ...(data.sortOrder !== undefined
      ? {
          sortOrder: data.sortOrder,
        }
      : {}),
    ...(data.isActive !== undefined
      ? {
          isActive: data.isActive,
        }
      : {}),
    ...(data.startAt !== undefined
      ? {
          startAt: data.startAt ? new Date(data.startAt) : null,
        }
      : {}),
    ...(data.endAt !== undefined
      ? {
          endAt: data.endAt ? new Date(data.endAt) : null,
        }
      : {}),

    ...(desktopImage
      ? {
          desktopImageUrl: desktopImage.url,
          desktopImageFileId: desktopImage.fileId,
        }
      : {}),

    ...(data.mobileImageFileId === null
      ? {
          mobileImageUrl: null,
          mobileImageFileId: null,
        }
      : mobileImage
        ? {
            mobileImageUrl: mobileImage.url,
            mobileImageFileId: mobileImage.fileId,
          }
        : {}),
  };

  const updatedBanner = await prisma.banner.update({
    where: {
      id: bannerId,
    },
    data: updateData,
    include: {
      category: {
        select: {
          id: true,
          name: true,
          slug: true,
          isActive: true,
        },
      },
    },
  });

  const oldFilesToDelete: string[] = [];

  if (replacingDesktop) {
    oldFilesToDelete.push(existingBanner.desktopImageFileId);
  }

  if (
    data.mobileImageFileId === null &&
    existingBanner.mobileImageFileId
  ) {
    oldFilesToDelete.push(existingBanner.mobileImageFileId);
  } else if (replacingMobile && existingBanner.mobileImageFileId) {
    oldFilesToDelete.push(existingBanner.mobileImageFileId);
  }

  if (oldFilesToDelete.length > 0) {
    await cleanupBannerImages(oldFilesToDelete);
  }

  return updatedBanner;
}

// Hard-delete a banner.
export async function deleteBanner(bannerId: string) {
  const existingBanner = await prisma.banner.findUnique({
    where: {
      id: bannerId,
    },
    select: {
      id: true,
      desktopImageFileId: true,
      mobileImageFileId: true,
    },
  });

  if (!existingBanner) {
    throw new BannerServiceError("Banner not found", 404);
  }

  await prisma.banner.delete({
    where: {
      id: bannerId,
    },
  });

  const filesToDelete = [
    existingBanner.desktopImageFileId,
    ...(existingBanner.mobileImageFileId
      ? [existingBanner.mobileImageFileId]
      : []),
  ];

  await cleanupBannerImages(filesToDelete);

  return {
    id: bannerId,
  };
}

// Reorder banners in a single placement.
export async function reorderBanners(
  data: ReorderBannersInput,
) {
  const bannerIds = data.items.map((item) => item.id);

  const banners = await prisma.banner.findMany({
    where: {
      id: {
        in: bannerIds,
      },
    },
    select: {
      id: true,
      placement: true,
    },
  });

  if (banners.length !== bannerIds.length) {
    throw new BannerServiceError(
      "One or more banners were not found",
      404,
    );
  }

  const placements = new Set(
    banners.map((banner) => banner.placement),
  );

  if (placements.size !== 1) {
    throw new BannerServiceError(
      "All banners must belong to the same placement",
      400,
    );
  }

  await prisma.$transaction(
    data.items.map((item) =>
      prisma.banner.update({
        where: {
          id: item.id,
        },
        data: {
          sortOrder: item.sortOrder,
        },
      }),
    ),
  );

  return prisma.banner.findMany({
    where: {
      id: {
        in: bannerIds,
      },
    },
    orderBy: [
      {
        sortOrder: "asc",
      },
      {
        id: "asc",
      },
    ],
  });
}