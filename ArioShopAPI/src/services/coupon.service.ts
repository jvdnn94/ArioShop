import { Prisma } from "../generated/prisma/client";
import { prisma } from "../lib/prisma";
import type {
  CreateCouponInput,
  UpdateCouponInput,
} from "../validators/coupon.validator";

export class CouponServiceError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "CouponServiceError";
    this.statusCode = statusCode;
  }
}

function calculateCouponExpiration(
  startsAt: Date,
  validityDays: number,
): Date {
  const expiresAt = new Date(startsAt);
  expiresAt.setDate(expiresAt.getDate() + validityDays);

  return expiresAt;
}

// Create coupon
// Create coupon
export async function createCoupon(data: CreateCouponInput) {
  try {
    const startsAt = data.startsAt
      ? new Date(data.startsAt)
      : new Date();

    const expiresAt = calculateCouponExpiration(
      startsAt,
      data.validityDays,
    );

    return await prisma.coupon.create({
      data: {
        code: data.code,
        discountPercent: new Prisma.Decimal(data.discountPercent),
        minOrderAmount: new Prisma.Decimal(data.minOrderAmount ?? 0),
        maxDiscountAmount:
          data.maxDiscountAmount == null
            ? null
            : new Prisma.Decimal(data.maxDiscountAmount),
        usageLimit: data.usageLimit ?? null,
        validityDays: data.validityDays,
        startsAt,
        expiresAt,
        isActive: data.isActive ?? true,
      },
    });
  } catch (error: unknown) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new CouponServiceError(
        "A coupon with this code already exists",
        409,
      );
    }

    throw error;
  }
}



// Update coupon
export async function updateCoupon(
  couponId: string,
  data: UpdateCouponInput,
) {
  try {
    // Find existing coupon
    const existingCoupon = await prisma.coupon.findUnique({
      where: { id: couponId },
    });

    if (!existingCoupon) {
      throw new CouponServiceError("Coupon not found", 404);
    }

    // Determine new validity start date
    const startsAt = data.startsAt
      ? new Date(data.startsAt)
      : existingCoupon.startsAt;

    // Determine new validity duration
    const validityDays = data.validityDays ?? existingCoupon.validityDays;

    // Recalculate expiration only if validity settings changed
    const validityChanged =
      data.startsAt !== undefined ||
      data.validityDays !== undefined;

    const expiresAt = validityChanged
      ? calculateCouponExpiration(startsAt, validityDays)
      : existingCoupon.expiresAt;

    return await prisma.coupon.update({
      where: { id: couponId },
      data: {
        ...(data.code !== undefined && {
          code: data.code,
        }),

        ...(data.discountPercent !== undefined && {
          discountPercent: new Prisma.Decimal(data.discountPercent),
        }),

        ...(data.minOrderAmount !== undefined && {
          minOrderAmount: new Prisma.Decimal(data.minOrderAmount),
        }),

        ...(data.maxDiscountAmount !== undefined && {
          maxDiscountAmount:
            data.maxDiscountAmount === null
              ? null
              : new Prisma.Decimal(data.maxDiscountAmount),
        }),

        ...(data.usageLimit !== undefined && {
          usageLimit: data.usageLimit,
        }),

        ...(data.validityDays !== undefined && {
          validityDays,
        }),

        ...(data.startsAt !== undefined && {
          startsAt,
        }),

        ...(validityChanged && {
          expiresAt,
        }),

        ...(data.isActive !== undefined && {
          isActive: data.isActive,
        }),
      },
    });
  } catch (error: unknown) {
    if (error instanceof CouponServiceError) {
      throw error;
    }

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new CouponServiceError(
        "A coupon with this code already exists",
        409,
      );
    }

    throw error;
  }
}

// Get coupons
export async function getCoupons(
 page: number = 1,
  limit: number = 10,
  isActive?: boolean
) {
  const skip = (page - 1) * limit;

  const where: Prisma.CouponWhereInput = {
    ...(isActive !== undefined && { isActive }),
  };

  const [coupons, total] = await prisma.$transaction([
    prisma.coupon.findMany({
      where,
      skip,
      take: limit,
      orderBy: {
        createdAt: "desc",
      },
    }),

    prisma.coupon.count({ where }),
  ]);

  return {
    coupons,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

// Get coupon by ID
export async function getCouponById(couponId: string) {
  const coupon = await prisma.coupon.findUnique({
    where: {
      id: couponId,
    },
  });

  if (!coupon) {
    throw new CouponServiceError("Coupon not found", 404);
  }

  return coupon;
}

// Update coupon status
export async function updateCouponStatus(
  couponId: string,
  isActive: boolean,
) {
  const coupon = await prisma.coupon.findUnique({
    where: { id: couponId },
    select: { id: true },
  });

  if (!coupon) {
    throw new CouponServiceError("Coupon not found", 404);
  }

  return prisma.coupon.update({
    where: { id: couponId },
    data: { isActive },
  });
}
