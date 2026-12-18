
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

function calculateSellingPrice(
  price: Prisma.Decimal,
  discountPercent: Prisma.Decimal,
): Prisma.Decimal {
  return price
    .mul(new Prisma.Decimal(100).minus(discountPercent))
    .div(100)
    .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}

// Add selected variant to cart
export async function addCartItem(
  userId: string,
  variantId: string,
  quantity: number,
) {
  return prisma.$transaction(async (tx) => {
    const variant = await tx.productVariant.findUnique({
      where: { id: variantId },
      select: {
        id: true,
        colorName: true,
        stockQuantity: true,
        reservedQuantity: true,
        isActive: true,
        product: {
          select: {
            id: true,
            isActive: true,
            price: true,
            discountPercent: true,
          },
        },
      },
    });

    if (!variant) {
      throw new CartServiceError("Product variant not found", 404);
    }

    if (!variant.isActive || !variant.product.isActive) {
      throw new CartServiceError("Product variant is unavailable", 400);
    }

    const availableStock =
      variant.stockQuantity - variant.reservedQuantity;

    if (availableStock <= 0) {
      throw new CartServiceError("Selected color is out of stock", 400);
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
        data: { userId },
        select: { id: true },
      });
    }

    const existingItem = await tx.cartItem.findUnique({
      where: {
        cartId_variantId: {
          cartId: activeCart.id,
          variantId,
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
        where: { id: existingItem.id },
        data: { quantity: newQuantity },
      });
    }

    const unitPriceAtAddition = calculateSellingPrice(
      variant.product.price,
      variant.product.discountPercent,
    );

    return tx.cartItem.create({
      data: {
        cartId: activeCart.id,
        productId: variant.product.id,
        variantId,
        quantity,
        unitPriceAtAddition,
      },
    });
  });
}

// Get active cart
export async function getCart(userId: string) {
  const cart = await prisma.cart.findFirst({
    where: {
      userId,
      status: "ACTIVE",
    },
    include: {
      items: {
        include: {
          variant: {
            select: {
              id: true,
              colorName: true,
              colorHex: true,
              stockQuantity: true,
              reservedQuantity: true,
              isActive: true,
            },
          },
          product: {
            select: {
              id: true,
              name: true,
              slug: true,
              price: true,
              discountPercent: true,
              isActive: true,
              images: {
                orderBy: [
                  { isPrimary: "desc" },
                  { sortOrder: "asc" },
                  { createdAt: "asc" },
                  { id: "asc" },
                ],
                take: 1,
                select: {
                  id: true,
                  url: true,
                },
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
    };
  }

  const items = cart.items.map((item) => {
    const product = item.product;
    const variant = item.variant;

    const currentUnitPrice = calculateSellingPrice(
      product.price,
      product.discountPercent,
    );

    const availableStock =
      variant.stockQuantity - variant.reservedQuantity;

    let unavailableReason:
      | "OUT_OF_STOCK"
      | "PRODUCT_DEACTIVATED"
      | "VARIANT_DEACTIVATED"
      | "INSUFFICIENT_STOCK"
      | null = null;

    if (!product.isActive) {
      unavailableReason = "PRODUCT_DEACTIVATED";
    } else if (!variant.isActive) {
      unavailableReason = "VARIANT_DEACTIVATED";
    } else if (availableStock <= 0) {
      unavailableReason = "OUT_OF_STOCK";
    } else if (availableStock < item.quantity) {
      unavailableReason = "INSUFFICIENT_STOCK";
    }

    const isAvailable = unavailableReason === null;
    const priceDifference = currentUnitPrice.minus(
      item.unitPriceAtAddition,
    );

    const lineTotal = isAvailable
      ? currentUnitPrice.mul(item.quantity)
      : zero;

    return {
      id: item.id,
      productId: product.id,
      variantId: variant.id,
      name: product.name,
      slug: product.slug,
      colorName: variant.colorName,
      colorHex: variant.colorHex,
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

  const subtotal = items.reduce(
    (total, item) => total.plus(item.lineTotal),
    zero,
  );

  return {
    id: cart.id,
    items,
    subtotal,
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
        variant: {
          select: {
            isActive: true,
            stockQuantity: true,
            reservedQuantity: true,
          },
        },
        product: {
          select: {
            isActive: true,
          },
        },
      },
    });

    if (!item) {
      throw new CartServiceError("Cart item not found", 404);
    }

    if (!item.product.isActive || !item.variant.isActive) {
      throw new CartServiceError("Product variant is unavailable", 400);
    }

    const availableStock =
      item.variant.stockQuantity - item.variant.reservedQuantity;

    if (quantity > availableStock) {
      throw new CartServiceError(
        "Requested quantity exceeds available stock",
        400,
      );
    }

    return tx.cartItem.update({
      where: { id: itemId },
      data: { quantity },
    });
  });
}

// Remove item from active cart
export async function removeCartItem(userId: string, itemId: string) {
  const item = await prisma.cartItem.findFirst({
    where: {
      id: itemId,
      cart: {
        userId,
        status: "ACTIVE",
      },
    },
    select: { id: true },
  });

  if (!item) {
    throw new CartServiceError("Cart item not found", 404);
  }

  return prisma.cartItem.delete({
    where: { id: itemId },
  });
}

async function getOrCreateSavedCart(userId: string) {
  const existingCart = await prisma.cart.findFirst({
    where: {
      userId,
      status: "SAVED",
    },
    select: { id: true },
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
      select: { id: true },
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
        select: { id: true },
      });

      if (cart) return cart;
    }

    throw error;
  }
}

// Move active cart item to saved cart
export async function moveCartItemToSaved(
  userId: string,
  itemId: string,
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
      select: {
        id: true,
        variantId: true,
      },
    });

    if (!item) {
      throw new CartServiceError("Cart item not found", 404);
    }

    const savedCart = await getOrCreateSavedCart(userId);

    const existingSavedItem = await tx.cartItem.findUnique({
      where: {
        cartId_variantId: {
          cartId: savedCart.id,
          variantId: item.variantId,
        },
      },
      select: { id: true },
    });

    if (existingSavedItem) {
      await tx.cartItem.delete({
        where: { id: item.id },
      });

      return {
        message: "Product variant already exists in saved list",
      };
    }

    const movedItem = await tx.cartItem.updateMany({
      where: {
        id: item.id,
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
      throw new CartServiceError(
        "Cart item has already been moved",
        409,
      );
    }

    return {
      message: "Product variant moved to saved list successfully",
    };
  });
}

// Move saved variant to active cart
export async function moveSavedItemToCart(
  userId: string,
  itemId: string,
) {
  return prisma.$transaction(async (tx) => {
    const savedItem = await tx.cartItem.findFirst({
      where: {
        id: itemId,
        cart: {
          userId,
          status: "SAVED",
        },
      },
      select: {
        id: true,
        variantId: true,
      },
    });

    if (!savedItem) {
      throw new CartServiceError("Saved item not found", 404);
    }

    const variant = await tx.productVariant.findUnique({
      where: { id: savedItem.variantId },
      select: {
        id: true,
        isActive: true,
        stockQuantity: true,
        reservedQuantity: true,
        product: {
          select: {
            isActive: true,
            price: true,
            discountPercent: true,
          },
        },
      },
    });

    if (
      !variant ||
      !variant.isActive ||
      !variant.product.isActive
    ) {
      throw new CartServiceError("Product variant is unavailable", 400);
    }

    const availableStock =
      variant.stockQuantity - variant.reservedQuantity;

    if (availableStock < 1) {
      throw new CartServiceError("Selected color is out of stock", 400);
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
        cartId_variantId: {
          cartId: activeCart.id,
          variantId: variant.id,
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
        where: { id: savedItem.id },
      });

      return {
        message: "Product variant quantity increased and removed from saved list",
      };
    }

    const currentPrice = calculateSellingPrice(
      variant.product.price,
      variant.product.discountPercent,
    );

    await tx.cartItem.update({
      where: { id: savedItem.id },
      data: {
        cartId: activeCart.id,
        quantity: 1,
        unitPriceAtAddition: currentPrice,
      },
    });

    return {
      message: "Product variant moved to active cart successfully",
    };
  });
}

// Remove item from saved cart
export async function removeSavedItem(
  userId: string,
  itemId: string,
) {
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
    message: "Product variant removed from saved list successfully",
  };
}

// Get saved cart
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
          variantId: true,
          variant: {
            select: {
              colorName: true,
              colorHex: true,
              isActive: true,
            },
          },
          product: {
            select: {
              name: true,
              slug: true,
              isActive: true,
              images: {
                orderBy: [
                  { isPrimary: "desc" },
                  { sortOrder: "asc" },
                  { createdAt: "asc" },
                  { id: "asc" },
                ],
                take: 1,
                select: {
                  id: true,
                  url: true,
                },
              },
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
