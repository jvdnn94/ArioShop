import { Prisma } from "../generated/prisma/client";
import { prisma } from "../lib/prisma";

export class CartServiceError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "CartServiceError";
    this.statusCode = statusCode;
  }
}

// Calculate the current discounted selling price
function calculateSellingPrice(
  price: Prisma.Decimal,
  discountPercent: Prisma.Decimal,
): Prisma.Decimal {
  return price
    .mul(new Prisma.Decimal(100).minus(discountPercent))
    .div(100)
    .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}

function calculateCouponDiscount(
  subtotal: Prisma.Decimal,
  discountPercent: Prisma.Decimal,
  maxDiscountAmount: Prisma.Decimal | null,
): Prisma.Decimal {
  let discount = subtotal
    .mul(discountPercent)
    .div(100)
    .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

  if (maxDiscountAmount !== null) {
    discount = Prisma.Decimal.min(discount, maxDiscountAmount);
  }

  return discount;
}

// Add product to cart
export async function addCartItem(
  userId: string,
  productId: string,
  quantity: number,
) {
  return prisma.$transaction(async (tx) => {
    const product = await tx.product.findUnique({
      where: {
        id: productId,
      },
      select: {
        id: true,
        isActive: true,
        price: true,
        discountPercent: true,
        stockQuantity: true,
        reservedQuantity: true,
      },
    });

    if (!product) {
      throw new CartServiceError("Product not found", 404);
    }

    if (!product.isActive) {
      throw new CartServiceError("Product is unavailable", 400);
    }

    const availableStock = product.stockQuantity - product.reservedQuantity;

    if (availableStock <= 0) {
      throw new CartServiceError("Product is out of stock", 400);
    }

    const cart = await tx.cart.findFirst({
      where: {
        userId,
        status: "ACTIVE",
      },
      select: {
        id: true,
      },
    });

    const activeCart =
      cart ??
      (await tx.cart.create({
        data: {
          userId,
        },
        select: {
          id: true,
        },
      }));

    const existingItem = await tx.cartItem.findUnique({
      where: {
        cartId_productId: {
          cartId: activeCart.id,
          productId,
        },
      },
      select: {
        id: true,
        quantity: true,
      },
    });

    const newQuantity = (existingItem?.quantity ?? 0) + quantity;

    if (newQuantity > availableStock) {
      throw new CartServiceError(
        "Requested quantity exceeds available stock",
        400,
      );
    }

    if (existingItem) {
      return tx.cartItem.update({
        where: {
          id: existingItem.id,
        },
        data: {
          quantity: newQuantity,
        },
      });
    }

    const unitPriceAtAddition = calculateSellingPrice(
      product.price,
      product.discountPercent,
    );

    return tx.cartItem.create({
      data: {
        cartId: activeCart.id,
        productId,
        quantity,
        unitPriceAtAddition,
      },
    });
  });
}

export async function getCart(userId: string) {
  const cart = await prisma.cart.findFirst({
    where: { userId, status: "ACTIVE" },
    include: {
      coupon: true,
      items: {
        include: {
          product: {
            select: {
              id: true,
              name: true,
              slug: true,
              price: true,
              discountPercent: true,
              stockQuantity: true,
              reservedQuantity: true,
              isActive: true,
              images: {
                orderBy: { createdAt: "asc" },
                take: 1,
                select: { id: true, url: true },
              },
            },
          },
        },
      },
    },
  });

  const zero = new Prisma.Decimal(0);

  if (!cart) {
    return {
      id: null,
      items: [],
      subtotal: zero,
      coupon: null,
      couponDiscount: zero,
      totalAmount: zero,
    };
  }

  const items = cart.items.map((item) => {
    const product = item.product;

    const currentUnitPrice = calculateSellingPrice(
      product.price,
      product.discountPercent,
    );

    const availableStock = product.stockQuantity - product.reservedQuantity;

    let unavailableReason:
      | "OUT_OF_STOCK"
      | "PRODUCT_DEACTIVATED"
      | "INSUFFICIENT_STOCK"
      | null = null;

    if (!product.isActive) {
      unavailableReason = "PRODUCT_DEACTIVATED";
    } else if (availableStock <= 0) {
      unavailableReason = "OUT_OF_STOCK";
    } else if (availableStock < item.quantity) {
      unavailableReason = "INSUFFICIENT_STOCK";
    }

    const isAvailable = unavailableReason === null;

    const priceDifference = currentUnitPrice.minus(item.unitPriceAtAddition);

    const lineTotal = isAvailable ? currentUnitPrice.mul(item.quantity) : zero;

    return {
      id: item.id,
      productId: product.id,
      name: product.name,
      slug: product.slug,
      image: product.images[0] ?? null,
      quantity: item.quantity,
      unitPriceAtAddition: item.unitPriceAtAddition,
      currentUnitPrice,
      priceDifference,
      totalPriceDifference: priceDifference.mul(item.quantity),
      lineTotal,
      availableStock,
      isAvailable,
      unavailableReason,
    };
  });

  // مجموع قیمت محصولات قابل خرید، پس از تخفیف اختصاصی
  const subtotal = items.reduce(
    (total, item) => total.plus(item.lineTotal),
    zero,
  );

  let couponDiscount = zero;

  let coupon: {
    id: string;
    code: string;
    discountPercent: Prisma.Decimal;
    isValid: boolean;
    invalidReason: string | null;
  } | null = null;

  if (cart.coupon) {
    const currentCoupon = cart.coupon;
    const now = new Date();

    let invalidReason: string | null = null;

    if (!currentCoupon.isActive) {
      invalidReason = "COUPON_INACTIVE";
    } else if (currentCoupon.startsAt > now) {
      invalidReason = "COUPON_NOT_STARTED";
    } else if (currentCoupon.expiresAt <= now) {
      invalidReason = "COUPON_EXPIRED";
    } else if (subtotal.lessThan(currentCoupon.minOrderAmount)) {
      invalidReason = "MIN_ORDER_AMOUNT_NOT_MET";
    }

    // بررسی ظرفیت و سابقه استفاده مشتری
    if (!invalidReason) {
      const [reservedCount, userUsageCount] = await Promise.all([
        prisma.couponUsage.count({
          where: {
            couponId: currentCoupon.id,
            status: "RESERVED",
          },
        }),

        prisma.couponUsage.count({
          where: {
            couponId: currentCoupon.id,
            userId,
            status: {
              in: ["RESERVED", "REDEEMED"],
            },
          },
        }),
      ]);

      if (
        currentCoupon.usageLimit !== null &&
        currentCoupon.usedCount + reservedCount >= currentCoupon.usageLimit
      ) {
        invalidReason = "COUPON_USAGE_LIMIT_REACHED";
      } else if (userUsageCount > 0) {
        invalidReason = "COUPON_ALREADY_USED";
      }
    }

    const isValid = invalidReason === null;

    if (isValid) {
      couponDiscount = calculateCouponDiscount(
        subtotal,
        currentCoupon.discountPercent,
        currentCoupon.maxDiscountAmount,
      );
    }

    coupon = {
      id: currentCoupon.id,
      code: currentCoupon.code,
      discountPercent: currentCoupon.discountPercent,
      isValid,
      invalidReason,
    };
  }

  const totalAmount = subtotal.minus(couponDiscount);

  return {
    id: cart.id,
    items,
    subtotal,
    coupon,
    couponDiscount,
    totalAmount,
  };
}

// Update cart item quantity
export async function updateCartItem(
  userId: string,
  itemId: string,
  quantity: number,
) {
  return prisma.$transaction(async (tx) => {
    const item = await tx.cartItem.findFirst({
      where: {
        id: itemId,
        cart: {
          userId,
          status: "ACTIVE",
        },
      },
      include: {
        product: {
          select: {
            isActive: true,
            stockQuantity: true,
            reservedQuantity: true,
          },
        },
      },
    });

    if (!item) {
      throw new CartServiceError("Cart item not found", 404);
    }

    if (!item.product.isActive) {
      throw new CartServiceError("Product is unavailable", 400);
    }

    const availableStock =
      item.product.stockQuantity - item.product.reservedQuantity;

    if (quantity > availableStock) {
      throw new CartServiceError(
        "Requested quantity exceeds available stock",
        400,
      );
    }

    return tx.cartItem.update({
      where: {
        id: itemId,
      },
      data: {
        quantity,
      },
    });
  });
}

// Remove product from cart
export async function removeCartItem(userId: string, itemId: string) {
  const item = await prisma.cartItem.findFirst({
    where: {
      id: itemId,
      cart: {
        userId,
        status: "ACTIVE",
      },
    },
    select: {
      id: true,
    },
  });

  if (!item) {
    throw new CartServiceError("Cart item not found", 404);
  }

  return prisma.cartItem.delete({
    where: {
      id: itemId,
    },
  });
}

export async function applyCartCoupon(userId: string, code: string) {
  // 1. Find active cart
  const cart = await prisma.cart.findFirst({
    where: {
      userId,
      status: "ACTIVE",
    },
    select: {
      id: true,
      couponId: true,
    },
  });

  if (!cart) {
    throw new CartServiceError("Cart not found", 404);
  }

  // 2. Prevent applying another coupon
  if (cart.couponId) {
    throw new CartServiceError(
      "A coupon is already applied. Remove it first.",
      400,
    );
  }

  // 3. Find coupon
  const coupon = await prisma.coupon.findUnique({
    where: { code },
  });

  if (!coupon) {
    throw new CartServiceError("Invalid coupon code", 400);
  }

  const now = new Date();

  // 4. Validate coupon status and validity period
  if (!coupon.isActive) {
    throw new CartServiceError("Coupon is inactive", 400);
  }

  if (coupon.startsAt > now) {
    throw new CartServiceError("Coupon is not started yet", 400);
  }

  if (coupon.expiresAt <= now) {
    throw new CartServiceError("Coupon has expired", 400);
  }

  // 5. Get current cart subtotal
  const currentCart = await getCart(userId);

  if (currentCart.subtotal.lessThanOrEqualTo(0)) {
    throw new CartServiceError("Cart has no available products", 400);
  }

  // 6. Validate minimum order amount
  if (currentCart.subtotal.lessThan(coupon.minOrderAmount)) {
    throw new CartServiceError(
      "Minimum order amount for this coupon is not met",
      400,
    );
  }

  // 7. Check coupon usage capacity and user usage
  const [reservedCount, userUsageCount] = await Promise.all([
    prisma.couponUsage.count({
      where: {
        couponId: coupon.id,
        status: "RESERVED",
      },
    }),

    prisma.couponUsage.count({
      where: {
        couponId: coupon.id,
        userId,
        status: {
          in: ["RESERVED", "REDEEMED"],
        },
      },
    }),
  ]);

  if (
    coupon.usageLimit !== null &&
    coupon.usedCount + reservedCount >= coupon.usageLimit
  ) {
    throw new CartServiceError("Coupon usage limit reached", 400);
  }

  if (userUsageCount > 0) {
    throw new CartServiceError("You have already used this coupon", 400);
  }

  // 8. Attach coupon to cart
  const result = await prisma.cart.updateMany({
    where: {
      id: cart.id,
      userId,
      status: "ACTIVE",
      couponId: null,
    },
    data: {
      couponId: coupon.id,
    },
  });

  if (result.count === 0) {
    throw new CartServiceError(
      "A coupon is already applied or cart is unavailable",
      400,
    );
  }

  return {
    message: "Coupon applied successfully",
    couponCode: coupon.code,
  };
}

export async function removeCartCoupon(userId: string) {
  const cart = await prisma.cart.findFirst({
    where: {
      userId,
      status: "ACTIVE",
    },
    select: {
      id: true,
      couponId: true,
    },
  });

  if (!cart) {
    throw new CartServiceError("Cart not found", 404);
  }

  if (!cart.couponId) {
    return {
      message: "No coupon is applied to the cart",
    };
  }

  await prisma.cart.updateMany({
    where: {
      id: cart.id,
      userId,
      status: "ACTIVE",
      couponId: cart.couponId,
    },
    data: {
      couponId: null,
    },
  });

  return {
    message: "Coupon removed successfully",
  };
}

async function getOrCreateSavedCart(userId: string) {
  const existingCart = await prisma.cart.findFirst({
    where: {
      userId,
      status: "SAVED",
    },
    select: {
      id: true,
    },
  });

  if (existingCart) {
    return existingCart;
  }

  try {
    return await prisma.cart.create({
      data: {
        userId,
        status: "SAVED",
      },
      select: {
        id: true,
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const cart = await prisma.cart.findFirst({
        where: {
          userId,
          status: "SAVED",
        },
        select: {
          id: true,
        },
      });

      if (cart) {
        return cart;
      }
    }

    throw error;
  }
}

export async function moveCartItemToSaved(userId: string, itemId: string) {
  return prisma.$transaction(async (tx) => {
    // 1. بررسی اینکه آیتم متعلق به سبد فعال همین کاربر باشد
    const itemInActiveCart = await tx.cartItem.findFirst({
      where: {
        id: itemId,
        cart: {
          userId,
          status: "ACTIVE",
        },
      },
      select: {
        id: true,
        productId: true,
      },
    });

    if (!itemInActiveCart) {
      throw new CartServiceError("Cart item not found", 404);
    }

    // 2. پیدا کردن لیست خرید آینده
    const savedCart = await getOrCreateSavedCart(userId);

    // 4. بررسی وجود همین محصول در لیست خرید آینده
    const existingSavedItem = await tx.cartItem.findUnique({
      where: {
        cartId_productId: {
          cartId: savedCart.id,
          productId: itemInActiveCart.productId,
        },
      },
      select: {
        id: true,
      },
    });

    // 5. اگر محصول قبلاً ذخیره شده باشد،
    // آیتم سبد فعال حذف و آیتم ذخیره‌شده حفظ می‌شود
    if (existingSavedItem) {
      await tx.cartItem.delete({
        where: {
          id: itemInActiveCart.id,
        },
      });

      return {
        message: "Product already exists in saved list",
      };
    }

    // 6. انتقال همان رکورد به سبد SAVED
    const movedItem = await tx.cartItem.updateMany({
      where: {
        id: itemInActiveCart.id,
        cart: {
          userId,
          status: "ACTIVE",
        },
      },
      data: {
        cartId: savedCart.id,
        quantity: 1,
      },
    });

    if (movedItem.count === 0) {
      throw new CartServiceError("Cart item has already been moved", 409);
    }

    return {
      message: "Product moved to saved list successfully",
    };
  });
}

export async function moveSavedItemToCart(userId: string, itemId: string) {
  return prisma.$transaction(async (tx) => {
    const itemInSavedCart = await tx.cartItem.findFirst({
      where: {
        id: itemId,
        cart: {
          userId,
          status: "SAVED",
        },
      },
      select: {
        id: true,
        productId: true,
      },
    });

    if (!itemInSavedCart) {
      throw new CartServiceError("Saved item not found", 404);
    }

    const product = await tx.product.findUnique({
      where: { id: itemInSavedCart.productId },
      select: {
        isActive: true,
        stockQuantity: true,
        reservedQuantity: true,
        price: true,
        discountPercent: true,
      },
    });

    if (!product || !product.isActive) {
      throw new CartServiceError("Product is unavailable", 400);
    }

    const availableStock = product.stockQuantity - product.reservedQuantity;

    if (availableStock < 1) {
      throw new CartServiceError("Product is out of stock", 400);
    }

    let activeCart = await tx.cart.findFirst({
      where: {
        userId,
        status: "ACTIVE",
      },
      select: { id: true },
    });

    if (!activeCart) {
      activeCart = await tx.cart.create({
        data: {
          userId,
          status: "ACTIVE",
        },
        select: { id: true },
      });
    }

    const existingActiveItem = await tx.cartItem.findUnique({
      where: {
        cartId_productId: {
          cartId: activeCart.id,
          productId: itemInSavedCart.productId,
        },
      },
      select: {
        id: true,
        quantity: true,
      },
    });

    if (existingActiveItem) {
      if (existingActiveItem.quantity + 1 > availableStock) {
        throw new CartServiceError("Insufficient stock", 400);
      }

      const updatedItem = await tx.cartItem.updateMany({
        where: {
          id: existingActiveItem.id,
          quantity: {
            lt: availableStock,
          },
        },
        data: {
          quantity: {
            increment: 1,
          },
        },
      });

      if (updatedItem.count === 0) {
        throw new CartServiceError("Insufficient stock", 400);
      }

      await tx.cartItem.delete({
        where: { id: itemInSavedCart.id },
      });

      return {
        message: "Product quantity increased and removed from saved list",
      };
    }

    const currentDiscountedPrice = product.price
      .mul(new Prisma.Decimal(100).sub(product.discountPercent))
      .div(100)
      .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

    await tx.cartItem.update({
      where: { id: itemInSavedCart.id },
      data: {
        cartId: activeCart.id,
        quantity: 1,
        unitPriceAtAddition: currentDiscountedPrice,
      },
    });

    return {
      message: "Product moved to active cart successfully",
    };
  });
}

export async function removeSavedItem(userId: string, itemId: string) {
  const result = await prisma.cartItem.deleteMany({
    where: {
      id: itemId,
      cart: {
        userId,
        status: "SAVED",
      },
    },
  });

  if (result.count === 0) {
    throw new CartServiceError("Saved item not found", 404);
  }

  return {
    message: "Product removed from saved list successfully",
  };
}

export async function getSavedCart(userId: string) {
  const savedCart = await prisma.cart.findFirst({
    where: {
      userId,
      status: "SAVED",
    },
    select: {
      id: true,
      items: {
        select: {
          id: true,
          productId: true,
          product: {
            select: {
              name: true,
            },
          },
        },
      },
    },
  });

  if (!savedCart) {
    return {
      id: null,
      items: [],
    };
  }

  return savedCart;
}
