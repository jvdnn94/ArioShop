import { z } from "zod";
import { InventoryMovementType } from "../generated/prisma/client";
const MAX_STOCK_VALUE = 2_147_483_647;

// Restock inventory
const restockSchema = z.object({
  type: z.literal("RESTOCK"),

  quantity: z
    .number()
    .int("Quantity must be an integer")
    .positive("Quantity must be greater than zero")
    .max(MAX_STOCK_VALUE, "Quantity exceeds the allowed limit"),

  description: z.string().trim().max(1000).optional(),
});

// Record damaged products
const damageSchema = z.object({
  type: z.literal("DAMAGE"),

  quantity: z
    .number()
    .int("Quantity must be an integer")
    .positive("Quantity must be greater than zero")
    .max(MAX_STOCK_VALUE, "Quantity exceeds the allowed limit"),

  description: z.string().trim().max(1000).optional(),
});

// Adjust inventory to the actual stock
const adjustmentSchema = z.object({
  type: z.literal("ADJUSTMENT"),

  stockQuantity: z
    .number()
    .int("Stock quantity must be an integer")
    .min(0, "Stock quantity cannot be negative")
    .max(MAX_STOCK_VALUE, "Stock quantity exceeds the allowed limit"),

  description: z.string().trim().max(1000).optional(),
});

// Get inventory history
export const inventoryHistoryQuerySchema = z.object({
  page: z.coerce
    .number()
    .int("Page must be an integer")
    .min(1, "Page must be at least 1")
    .default(1),

  limit: z.coerce
    .number()
    .int("Limit must be an integer")
    .min(1, "Limit must be at least 1")
    .max(100, "Limit cannot exceed 100")
    .default(20),

  type: z.nativeEnum(InventoryMovementType).optional(),
});

export type InventoryHistoryQuery = z.infer<typeof inventoryHistoryQuerySchema>;

export const inventoryMovementSchema = z.discriminatedUnion("type", [
  restockSchema,
  damageSchema,
  adjustmentSchema,
]);

export type InventoryMovementInput = z.infer<typeof inventoryMovementSchema>;
