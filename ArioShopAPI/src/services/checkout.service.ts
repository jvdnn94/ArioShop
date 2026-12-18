import { Prisma } from "../generated/prisma/client";
import { prisma } from "../lib/prisma";
import type { CheckoutInput } from "../validators/checkout.validator";
import { getCart } from "./cart.service";

export class CheckoutError extends Error {
  constructor(
    message: string,
    public statusCode: number,
  ) {
    super(message);
    this.name = "CheckoutError";
  }
}

async function loadCheckoutData(
  tx: Prisma.TransactionClient,
  userId: string,
  addressId: string,
) {
  // 1. Find selected address belonging to the user
  const address = await tx.address.findFirst({
    where: {
      id: addressId,
      userId,
    },
  });

  if (!address) {
    throw new CheckoutError("Shipping address not found", 400);
  }

  // 2. Find active cart with items
  const cart = await tx.cart.findFirst({
    where: {
      userId,
      status: "ACTIVE",
    },
    include: {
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
            },
          },
          variant: {
            select: {
              id: true,
              colorName: true,
              colorHex: true,
              isActive: true,
              stockQuantity: true,
              reservedQuantity: true,
            },
          },
        },
      },
    },
  });

  if (!cart || cart.items.length === 0) {
    throw new CheckoutError("Cart is empty", 400);
  }

  // 3. Validate product availability
  for (const item of cart.items) {
    if (!item.product.isActive) {
      throw new CheckoutError(
        `Product "${item.product.name}" is unavailable`,
        400,
      );
    }
    if (!item.variant.isActive) {
      throw new CheckoutError(
        `Selected color "${item.variant.colorName}" is unavailable`,
        400,
      );
    }

    if (
      item.variant.stockQuantity - item.variant.reservedQuantity <
      item.quantity
    ) {
      throw new CheckoutError(
        `Insufficient stock for color "${item.variant.colorName}"`,
        400,
      );
    }
  }

  return {
    address,
    cart,
  };
}

async function reserveProductStock(
  tx: Prisma.TransactionClient,
  variantId: string,
  quantity: number,
) {
  const reserved = await tx.$queryRaw<Array<{ id: string }>>`
    UPDATE "ProductVariant" AS v
    SET "reservedQuantity" = v."reservedQuantity" + ${quantity}
    FROM "Product" AS p
    WHERE v."id" = ${variantId}
      AND p."id" = v."productId"
      AND v."isActive" = true
      AND p."isActive" = true
      AND v."stockQuantity" - v."reservedQuantity" >= ${quantity}
    RETURNING v."id"
  `;

  if (reserved.length === 0) {
    throw new CheckoutError(
      "Insufficient stock or product variant unavailable",
      400,
    );
  }
}

export async function previewCheckoutCoupon(
  userId: string,
  couponCode: string,
) {
  // 1. Normalize coupon code
  const normalizedCode = couponCode.trim();

  // 2. Get cart and subtotal after product discounts
  const cart = await getCart(userId);

  if (!cart.id || cart.subtotal.lte(0)) {
    throw new CheckoutError("Cart has no available products", 400);
  }

  // 3. Find coupon by code
  const coupon = await prisma.coupon.findUnique({
    where: {
      code: normalizedCode,
    },
  });

  if (!coupon) {
    throw new CheckoutError("Invalid coupon code", 400);
  }

  const now = new Date();

  // 4. Validate coupon status and dates
  if (!coupon.isActive) {
    throw new CheckoutError("Coupon is inactive", 400);
  }

  if (coupon.startsAt > now || coupon.expiresAt <= now) {
    throw new CheckoutError("Coupon has expired or is not yet valid", 400);
  }

  // 5. Validate minimum order amount
  if (cart.subtotal.lt(coupon.minOrderAmount)) {
    throw new CheckoutError(
      "Minimum order amount for this coupon is not met",
      400,
    );
  }

  // 6. Check coupon capacity and user's previous usage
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
    throw new CheckoutError("Coupon usage limit reached", 400);
  }

  if (userUsageCount > 0) {
    throw new CheckoutError("You have already used this coupon", 400);
  }

  // 7. Calculate discount and final amount
  const couponDiscount = calculateCouponDiscount(cart.subtotal, coupon);

  const totalAmount = cart.subtotal.minus(couponDiscount);

  return {
    subtotal: cart.subtotal,
    coupon: {
      code: coupon.code,
      discountPercent: coupon.discountPercent,
    },
    couponDiscount,
    totalAmount,
  };
}

async function validateCheckoutCoupon(
  tx: Prisma.TransactionClient,
  userId: string,
  couponCode: string | null,
  subtotal: Prisma.Decimal,
) {
  if (!couponCode) {
    return null;
  }

  // 1. Find coupon using normalized code
  const normalizedCode = couponCode.trim();

  const existingCoupon = await tx.coupon.findUnique({
    where: {
      code: normalizedCode,
    },
    select: {
      id: true,
    },
  });

  if (!existingCoupon) {
    throw new CheckoutError("Invalid coupon code", 400);
  }

  // 2. Lock coupon row to prevent concurrent capacity conflicts
  const lockedCoupon = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT "id"
    FROM "Coupon"
    WHERE "id" = ${existingCoupon.id}
    FOR UPDATE
  `;

  if (lockedCoupon.length === 0) {
    throw new CheckoutError("Coupon not found", 400);
  }

  // 3. Get updated coupon data after acquiring lock
  const coupon = await tx.coupon.findUnique({
    where: {
      id: existingCoupon.id,
    },
  });

  if (!coupon || !coupon.isActive) {
    throw new CheckoutError("Coupon is not active", 400);
  }

  const now = new Date();

  if (coupon.startsAt > now || coupon.expiresAt <= now) {
    throw new CheckoutError("Coupon has expired or is not yet valid", 400);
  }

  // 4. Validate minimum order amount
  if (subtotal.lt(coupon.minOrderAmount)) {
    throw new CheckoutError("Minimum order amount not reached", 400);
  }

  // 5. Check user's previous usage
  const existingUsage = await tx.couponUsage.findFirst({
    where: {
      couponId: coupon.id,
      userId,
      status: {
        in: ["RESERVED", "REDEEMED"],
      },
    },
    select: {
      id: true,
    },
  });

  if (existingUsage) {
    throw new CheckoutError("You have already used this coupon", 400);
  }

  // 6. Check coupon capacity
  if (coupon.usageLimit !== null) {
    const reservedCount = await tx.couponUsage.count({
      where: {
        couponId: coupon.id,
        status: "RESERVED",
      },
    });

    if (coupon.usedCount + reservedCount >= coupon.usageLimit) {
      throw new CheckoutError("Coupon usage limit reached", 400);
    }
  }

  return coupon;
}

function calculateCouponDiscount(
  subtotal: Prisma.Decimal,
  coupon: {
    discountPercent: Prisma.Decimal;
    maxDiscountAmount: Prisma.Decimal | null;
  },
): Prisma.Decimal {
  let discount = subtotal
    .mul(coupon.discountPercent)
    .div(100)
    .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

  if (
    coupon.maxDiscountAmount !== null &&
    discount.gt(coupon.maxDiscountAmount)
  ) {
    discount = coupon.maxDiscountAmount;
  }

  return discount;
}

function calculateOrderTotal(
  subtotal: Prisma.Decimal,
  couponDiscount: Prisma.Decimal,
): Prisma.Decimal {
  const shippingCost = new Prisma.Decimal(0);

  return subtotal.minus(couponDiscount).plus(shippingCost);
}

// Allocate coupon discount proportionally using integer currency units
function allocateCouponDiscount(
  items: {
    variantId: string;
    lineTotal: Prisma.Decimal;
  }[],
  couponDiscount: Prisma.Decimal,
) {
  const total = items.reduce(
    (sum, item) => sum.plus(item.lineTotal),
    new Prisma.Decimal(0),
  );

  if (items.length === 0) {
    if (!couponDiscount.isZero()) {
      throw new CheckoutError("Coupon allocation failed", 500);
    }

    return [];
  }

  if (couponDiscount.lt(0) || couponDiscount.gt(total)) {
    throw new CheckoutError(
      "Invalid coupon discount amount",
      500,
    );
  }

  const totalCents = total.mul(100).toDecimalPlaces(0);
  const couponCents = couponDiscount.mul(100).toDecimalPlaces(0);

  if (totalCents.isZero()) {
    if (!couponCents.isZero()) {
      throw new CheckoutError(
        "Coupon allocation failed",
        500,
      );
    }

    return items.map((item) => ({
      variantId: item.variantId,
      couponDiscountAmount: new Prisma.Decimal(0),
      lineTotal: item.lineTotal,
    }));
  }

  const allocations = items.map((item) => {
    const itemCents = item.lineTotal
      .mul(100)
      .toDecimalPlaces(0);

    const allocatedCents = couponCents
      .mul(itemCents)
      .div(totalCents)
      .toDecimalPlaces(0, Prisma.Decimal.ROUND_DOWN);

    return {
      variantId: item.variantId,
      itemCents,
      allocatedCents,
    };
  });

  const allocatedTotal = allocations.reduce(
    (sum, item) => sum.plus(item.allocatedCents),
    new Prisma.Decimal(0),
  );

  let remainingCents = couponCents.minus(allocatedTotal);

  for (const allocation of allocations) {
    if (remainingCents.isZero()) {
      break;
    }

    if (allocation.allocatedCents.lt(allocation.itemCents)) {
      allocation.allocatedCents = allocation.allocatedCents.plus(1);
      remainingCents = remainingCents.minus(1);
    }
  }

  if (!remainingCents.isZero()) {
    throw new CheckoutError(
      "Coupon allocation failed",
      500,
    );
  }

  return allocations.map((item) => ({
    variantId: item.variantId,
    couponDiscountAmount: item.allocatedCents.div(100),
    lineTotal: item.itemCents
      .minus(item.allocatedCents)
      .div(100),
  }));
}

function calculateOrderItems(
  items: {
    variantId: string;
    quantity: number;
    variant: {
      colorName: string;
      colorHex: string | null;
    };
    product: {
      id: string;
      name: string;
      slug: string;
      price: Prisma.Decimal;
      discountPercent: Prisma.Decimal;
    };
  }[],
) {
  let originalSubtotal = new Prisma.Decimal(0);
  let productDiscount = new Prisma.Decimal(0);

  const orderItems = items.map((item) => {
    const originalLineTotal = item.product.price.mul(item.quantity);

    const productDiscountAmount = originalLineTotal
      .mul(item.product.discountPercent)
      .div(100)
      .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

    const lineTotal = originalLineTotal.minus(productDiscountAmount);

    originalSubtotal = originalSubtotal.plus(originalLineTotal);

    productDiscount = productDiscount.plus(productDiscountAmount);

    return {
      productId: item.product.id,
      variantId: item.variantId,
      colorName: item.variant.colorName,
      colorHex: item.variant.colorHex,
      productName: item.product.name,
      productSlug: item.product.slug,
      quantity: item.quantity,
      originalUnitPrice: item.product.price,
      productDiscountPercent: item.product.discountPercent,
      productDiscountAmount,
      lineTotal,
    };
  });

  return {
    orderItems,
    originalSubtotal,
    productDiscount,
    subtotal: originalSubtotal.minus(productDiscount),
  };
}

function prepareFinalOrderItems(
  orderItems: {
    productId: string;
    variantId: string;
    colorName: string;
    colorHex: string | null;
    productName: string;
    productSlug: string;
    quantity: number;
    originalUnitPrice: Prisma.Decimal;
    productDiscountPercent: Prisma.Decimal;
    productDiscountAmount: Prisma.Decimal;
    lineTotal: Prisma.Decimal;
  }[],
  couponDiscount: Prisma.Decimal,
) {
  const allocatedItems = allocateCouponDiscount(
    orderItems.map((item) => ({
      variantId: item.variantId,
      lineTotal: item.lineTotal,
    })),
    couponDiscount,
  );

  return orderItems.map((item) => {
    const allocation = allocatedItems.find(
      (allocated) => allocated.variantId === item.variantId,
    );

    if (!allocation) {
      throw new CheckoutError("Coupon allocation failed", 500);
    }

    return {
      ...item,
      couponDiscountAmount: allocation.couponDiscountAmount,
      lineTotal: allocation.lineTotal,
    };
  });
}

async function createOrderRecord(
  tx: Prisma.TransactionClient,
  data: {
    userId: string;
    cartId: string;
    address: {
      recipientName: string;
      recipientPhone: string;
      province: string;
      city: string;
      addressLine: string;
      postalCode: string;
    };
    coupon: Prisma.CouponGetPayload<{}> | null;
    subtotal: Prisma.Decimal;
    productDiscount: Prisma.Decimal;
    couponDiscount: Prisma.Decimal;
    totalAmount: Prisma.Decimal;
    orderItems: {
      productId: string;
      productName: string;
      productSlug: string;
      quantity: number;
      originalUnitPrice: Prisma.Decimal;
      productDiscountPercent: Prisma.Decimal;
      productDiscountAmount: Prisma.Decimal;
      couponDiscountAmount: Prisma.Decimal;
      lineTotal: Prisma.Decimal;
      variantId: string;
      colorName: string;
      colorHex: string | null;
    }[];
    paymentExpiresAt: Date;
  },
) {
  return tx.order.create({
    data: {
      userId: data.userId,
      cartId: data.cartId,

      subtotal: data.subtotal,
      productDiscount: data.productDiscount,
      couponDiscount: data.couponDiscount,
      shippingCost: new Prisma.Decimal(0),
      totalAmount: data.totalAmount,

      couponId: data.coupon?.id ?? null,
      couponCode: data.coupon?.code ?? null,
      couponDiscountPercent: data.coupon?.discountPercent ?? null,
      couponMinOrderAmount: data.coupon?.minOrderAmount ?? null,
      couponMaxDiscountAmount: data.coupon?.maxDiscountAmount ?? null,

      shippingRecipientName: data.address.recipientName,
      shippingRecipientPhone: data.address.recipientPhone,
      shippingProvince: data.address.province,
      shippingCity: data.address.city,
      shippingAddressLine: data.address.addressLine,
      shippingPostalCode: data.address.postalCode,

      paymentExpiresAt: data.paymentExpiresAt,

      items: {
        create: data.orderItems.map((item) => ({
          productId: item.productId,
          variantId: item.variantId,
          colorName: item.colorName,
          colorHex: item.colorHex,
          productName: item.productName,
          productSlug: item.productSlug,
          quantity: item.quantity,
          originalUnitPrice: item.originalUnitPrice,
          productDiscountPercent: item.productDiscountPercent,
          productDiscountAmount: item.productDiscountAmount,
          couponDiscountAmount: item.couponDiscountAmount,
          lineTotal: item.lineTotal,
        })),
      },
    },
    include: {
      items: true,
    },
  });
}

async function reserveCouponUsage(
  tx: Prisma.TransactionClient,
  data: {
    couponId: string;
    userId: string;
    orderId: string;
  },
) {
  return tx.couponUsage.create({
    data: {
      couponId: data.couponId,
      userId: data.userId,
      orderId: data.orderId,
      status: "RESERVED",
    },
  });
}

async function replaceActiveCart(
  tx: Prisma.TransactionClient,
  userId: string,
  cartId: string,
) {
  const result = await tx.cart.updateMany({
    where: {
      id: cartId,
      userId,
      status: "ACTIVE",
    },
    data: {
      status: "CONVERTED",
    },
  });

  if (result.count !== 1) {
    throw new CheckoutError("Cart is no longer active", 409);
  }

  return tx.cart.create({
    data: {
      userId,
      status: "ACTIVE",
    },
  });
}

async function reserveCartStock(
  tx: Prisma.TransactionClient,
  items: {
    variantId: string;
    quantity: number;
  }[],
) {
  for (const item of items) {
    await reserveProductStock(tx, item.variantId, item.quantity);
  }
}

export async function createCheckoutOrder(userId: string, data: CheckoutInput) {
  return prisma.$transaction(async (tx) => {
    const { address, cart } = await loadCheckoutData(
      tx,
      userId,
      data.addressId,
    );

    const { orderItems, originalSubtotal, productDiscount, subtotal } =
      calculateOrderItems(cart.items);

    // Final coupon validation at order creation
    const coupon = await validateCheckoutCoupon(
      tx,
      userId,
      data.couponCode ?? null,
      subtotal,
    );

    // Calculate coupon discount
    const couponDiscount = coupon
      ? calculateCouponDiscount(subtotal, coupon)
      : new Prisma.Decimal(0);

    const totalAmount = calculateOrderTotal(subtotal, couponDiscount);

    // Reserve product stock
    await reserveCartStock(tx, cart.items);

    // Allocate coupon discount across order items
    const finalOrderItems = prepareFinalOrderItems(orderItems, couponDiscount);

    const paymentExpiresAt = new Date(Date.now() + 30 * 60 * 1000);

    const order = await createOrderRecord(tx, {
      userId,
      cartId: cart.id,
      address,
      coupon,
      subtotal: originalSubtotal,
      productDiscount,
      couponDiscount,
      totalAmount,
      orderItems: finalOrderItems,
      paymentExpiresAt,
    });

    // Reserve coupon usage
    if (coupon) {
      await reserveCouponUsage(tx, {
        couponId: coupon.id,
        userId,
        orderId: order.id,
      });
    }

    // Convert old cart and create a new active cart
    await replaceActiveCart(tx, userId, cart.id);

    return order;
  });
}
