/*
  Warnings:

  - Added the required column `unitPriceAtAddition` to the `CartItem` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "CartItemUnavailableReason" AS ENUM ('OUT_OF_STOCK', 'PRODUCT_DEACTIVATED', 'PRODUCT_UNAVAILABLE', 'INSUFFICIENT_STOCK');

-- AlterTable
ALTER TABLE "CartItem" ADD COLUMN     "unitPriceAtAddition" DECIMAL(12,2) NOT NULL;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "paymentExpiresAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "reservedQuantity" INTEGER NOT NULL DEFAULT 0;
