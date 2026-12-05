-- AlterEnum
ALTER TYPE "OrderStatus" ADD VALUE 'EXPIRED';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "PaymentProvider" ADD VALUE 'STRIPE';
ALTER TYPE "PaymentProvider" ADD VALUE 'PASARGAD';

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "couponDiscountPercent" DECIMAL(5,2),
ADD COLUMN     "couponMaxDiscountAmount" DECIMAL(12,2),
ADD COLUMN     "couponMinOrderAmount" DECIMAL(12,2),
ADD COLUMN     "paidAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN     "costPrice" DECIMAL(12,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "costPrice" DECIMAL(12,2) NOT NULL DEFAULT 0;
