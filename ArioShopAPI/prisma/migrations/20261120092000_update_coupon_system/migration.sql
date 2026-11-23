
BEGIN;

-- ==========================================
-- 1. Coupon
-- ==========================================

DROP INDEX "Coupon_expiresAt_idx";
DROP INDEX "Coupon_isActive_idx";

ALTER TABLE "Coupon"
    RENAME COLUMN "maxDiscount" TO "maxDiscountAmount";

ALTER TABLE "Coupon"
    RENAME COLUMN "usageCount" TO "usedCount";

ALTER TABLE "Coupon"
    ADD COLUMN "discountPercent" DECIMAL(5,2) NOT NULL,
    ADD COLUMN "validityDays" INTEGER NOT NULL;

UPDATE "Coupon"
SET "minOrderAmount" = 0
WHERE "minOrderAmount" IS NULL;

ALTER TABLE "Coupon"
    ALTER COLUMN "minOrderAmount" SET DEFAULT 0,
    ALTER COLUMN "minOrderAmount" SET NOT NULL;

ALTER TABLE "Coupon"
    ALTER COLUMN "startsAt" SET NOT NULL,
    ALTER COLUMN "expiresAt" SET NOT NULL;

ALTER TABLE "Coupon"
    DROP COLUMN "type",
    DROP COLUMN "value";

DROP TYPE "CouponType";

CREATE INDEX "Coupon_isActive_startsAt_expiresAt_idx"
ON "Coupon" ("isActive", "startsAt", "expiresAt");


-- ==========================================
-- 2. CouponUsage
-- ==========================================

CREATE TYPE "CouponUsageStatus" AS ENUM (
    'RESERVED',
    'REDEEMED',
    'RELEASED'
);

DROP INDEX "CouponUsage_couponId_userId_key";

ALTER TABLE "CouponUsage"
    ADD COLUMN "status" "CouponUsageStatus" NOT NULL DEFAULT 'RESERVED',
    ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE "CouponUsage"
    ALTER COLUMN "updatedAt" DROP DEFAULT;

ALTER TABLE "CouponUsage"
    ALTER COLUMN "usedAt" DROP NOT NULL,
    ALTER COLUMN "usedAt" DROP DEFAULT;

CREATE INDEX "CouponUsage_couponId_status_idx"
ON "CouponUsage" ("couponId", "status");

CREATE INDEX "CouponUsage_userId_couponId_idx"
ON "CouponUsage" ("userId", "couponId");

COMMIT;
