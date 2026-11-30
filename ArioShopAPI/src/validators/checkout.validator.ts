import { z } from "zod";

export const checkoutSchema = z.object({
  addressId: z.string().min(1),
  couponCode: z.string().trim().min(1).optional(),
}).strict();;

export const checkoutCouponSchema = z.object({
  couponCode: z.string().trim().min(1, "Coupon code is required"),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;

export type CheckoutCouponInput = z.infer<typeof checkoutCouponSchema>;


