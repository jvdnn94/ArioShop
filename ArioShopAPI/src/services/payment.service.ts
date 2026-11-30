
import type { PaymentProvider as PaymentProviderType, Prisma } from "../generated/prisma/client";
import { prisma } from "../lib/prisma";
import { getPaymentProvider } from "../payments/payment-provider.factory";

export class PaymentError extends Error {
  constructor(
    message: string,
    public statusCode: number,
  ) {
    super(message);
    this.name = "PaymentError";
  }
}
export async function initiateOrderPayment(
  userId: string,
  orderId: string,
  callbackUrl: string,
  providerType: PaymentProviderType = "MOCK",
) {
  const provider = getPaymentProvider(providerType);

  const { order, payment } = await prisma.$transaction(
    async (tx) => {
      // قفل کردن سفارش برای جلوگیری از درخواست‌های هم‌زمان
      await tx.$queryRaw`
        SELECT "id"
        FROM "Order"
        WHERE "id" = ${orderId}
        FOR UPDATE
      `;

      const order = await tx.order.findFirst({
        where: { id: orderId, userId },
      });

      if (!order) {
        throw new PaymentError("Order not found", 404);
      }

      if (order.status !== "PENDING_PAYMENT") {
        throw new PaymentError(
          "Order is not awaiting payment",
          400,
        );
      }

      if (
        !order.paymentExpiresAt ||
        order.paymentExpiresAt <= new Date()
      ) {
        throw new PaymentError(
          "Payment time has expired",
          400,
        );
      }

      const pendingPayment = await tx.payment.findFirst({
        where: {
          orderId,
          status: "PENDING",
        },
      });

      if (pendingPayment) {
        throw new PaymentError(
          "A payment attempt is already pending",
          409,
        );
      }

      const payment = await tx.payment.create({
        data: {
          orderId: order.id,
          amount: order.totalAmount,
          provider: providerType,
          status: "PENDING",
        },
      });

      return { order, payment };
    },
  );

  try {
    const result = await provider.createPayment({
      paymentId: payment.id,
      orderId: order.id,
      amount: payment.amount.toString(),
      callbackUrl,
    });

    // شکست قطعی در ایجاد درخواست پرداخت
    if (!result.success || !result.paymentUrl) {
      await prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: "FAILED",
          authority: result.authority,
          transactionId: result.transactionId,
          failureReason:
            result.errorMessage ??
            "Payment request creation failed",
        },
      });

      throw new PaymentError(
        result.errorMessage ?? "Unable to create payment request",
        502,
      );
    }

    const updatedPayment = await prisma.payment.update({
      where: { id: payment.id },
      data: {
        authority: result.authority,
        transactionId: result.transactionId,
      },
    });

    return {
      paymentId: updatedPayment.id,
      orderId: order.id,
      amount: updatedPayment.amount,
      provider: updatedPayment.provider,
      paymentUrl: result.paymentUrl,
    };
  } catch (error) {
    // خطای ارتباطی را شکست قطعی فرض نمی‌کنیم.
    // پرداخت PENDING می‌ماند تا وضعیت آن بررسی شود.

    if (!(error instanceof PaymentError)) {
      await prisma.payment.update({
        where: { id: payment.id },
        data: {
          failureReason:
            error instanceof Error
              ? error.message
              : "Unknown payment provider error",
        },
      });
    }

    throw error;
  }
}

async function finalizeProductSale(
  tx: Prisma.TransactionClient,
  item: {
    id: string;
    productId: string;
    quantity: number;
    productName: string;
  },
) {
  const updated = await tx.$queryRaw<
    Array<{
      id: string;
      stockBefore: number;
      stockAfter: number;
    }>
  >`
    UPDATE "Product"
    SET
      "stockQuantity" = "stockQuantity" - ${item.quantity},
      "reservedQuantity" = "reservedQuantity" - ${item.quantity},
      "soldQuantity" = "soldQuantity" + ${item.quantity}
    WHERE
      "id" = ${item.productId}
      AND "stockQuantity" >= ${item.quantity}
      AND "reservedQuantity" >= ${item.quantity}
    RETURNING
      "id",
      "stockQuantity" + ${item.quantity} AS "stockBefore",
      "stockQuantity" AS "stockAfter"
  `;

  if (updated.length === 0) {
    throw new PaymentError(
      "Unable to finalize product stock",
      409,
    );
  }

  await tx.inventoryMovement.create({
    data: {
      productId: item.productId,
      orderItemId: item.id,
      type: "SALE",
      quantity: -item.quantity,
      stockBefore: updated[0].stockBefore,
      stockAfter: updated[0].stockAfter,
      description: `Sale for order item ${item.id}`,
    },
  });
}


export async function verifyOrderPayment(
  paymentId: string,
  authority: string,
) {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: { order: true },
  });

  if (!payment) {
    throw new PaymentError("Payment not found", 404);
  }

  // Idempotency: prevent processing an already successful payment.
  if (payment.status === "SUCCESS") {
    return {
      success: true,
      alreadyVerified: true,
      orderId: payment.orderId,
    };
  }

  if (payment.status !== "PENDING") {
    throw new PaymentError("Payment is not pending", 400);
  }

  if (payment.authority !== authority) {
    throw new PaymentError("Invalid payment authority", 400);
  }

  const provider = getPaymentProvider(payment.provider);

  const result = await provider.verifyPayment({
    paymentId: payment.id,
    authority,
    amount: payment.amount.toString(),
  });

  // 1. Unknown result: keep payment pending.
  if (result.status === "UNKNOWN") {
    return {
      success: false,
      pending: true,
      orderId: payment.orderId,
      message: result.errorMessage,
    };
  }

  // 2. Definitive payment failure.
  if (result.status === "FAILED") {
    await prisma.payment.updateMany({
      where: {
        id: payment.id,
        status: "PENDING",
      },
      data: {
        status: "FAILED",
        transactionId: result.transactionId,
        failureReason:
          result.errorMessage ?? "Payment verification failed",
      },
    });

    return {
      success: false,
      pending: false,
      orderId: payment.orderId,
      message: result.errorMessage,
    };
  }

   // 3. Verified payment success.
  const finalized = await prisma.$transaction(async (tx) => {
    // Lock order to prevent concurrent finalization.
    await tx.$queryRaw`
      SELECT "id"
      FROM "Order"
      WHERE "id" = ${payment.orderId}
      FOR UPDATE
    `;

    // Lock payment to prevent duplicate processing.
    await tx.$queryRaw`
      SELECT "id"
      FROM "Payment"
      WHERE "id" = ${payment.id}
      FOR UPDATE
    `;

    const currentPayment = await tx.payment.findUnique({
      where: { id: payment.id },
    });

    const currentOrder = await tx.order.findUnique({
      where: { id: payment.orderId },
      include: {
        items: true,
        couponUsage: true,
      },
    });

    if (!currentPayment || !currentOrder) {
      throw new PaymentError("Payment or order not found", 404);
    }

    // Idempotency
    if (currentPayment.status === "SUCCESS") {
      return { alreadyFinalized: true };
    }

    if (currentPayment.status !== "PENDING") {
      throw new PaymentError("Payment is no longer pending", 409);
    }

    if (currentOrder.status !== "PENDING_PAYMENT") {
      throw new PaymentError("Order is no longer payable", 409);
    }

    // Finalize stock for every order item.
    for (const item of currentOrder.items) {
      await finalizeProductSale(tx, item);
    }

    const now = new Date();

    // Mark payment as successful.
    await tx.payment.update({
      where: { id: currentPayment.id },
      data: {
        status: "SUCCESS",
        transactionId: result.transactionId,
        paidAt: now,
        failureReason: null,
      },
    });

    // Mark order as paid.
    await tx.order.update({
      where: { id: currentOrder.id },
      data: {
        status: "PAID",
        paidAt: now,
      },
    });

    // Redeem reserved coupon usage.
    if (currentOrder.couponUsage?.status === "RESERVED") {
      const redeemed = await tx.couponUsage.updateMany({
        where: {
          id: currentOrder.couponUsage.id,
          status: "RESERVED",
        },
        data: {
          status: "REDEEMED",
          usedAt: now,
        },
      });

      if (redeemed.count === 1) {
        await tx.coupon.update({
          where: { id: currentOrder.couponUsage.couponId },
          data: {
            usedCount: { increment: 1 },
          },
        });
      }
    }

    return { alreadyFinalized: false };
  });

  return {
    success: true,
    alreadyVerified: finalized.alreadyFinalized,
    paymentId: payment.id,
    orderId: payment.orderId,
    transactionId: result.transactionId,
    referenceId: result.referenceId,
  };
}




