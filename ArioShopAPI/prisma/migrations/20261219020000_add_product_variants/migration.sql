
-- ProductVariant table
CREATE TABLE "ProductVariant" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "colorName" TEXT NOT NULL,
    "colorHex" TEXT,
    "stockQuantity" INTEGER NOT NULL DEFAULT 0,
    "reservedQuantity" INTEGER NOT NULL DEFAULT 0,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProductVariant_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ProductVariant_productId_fkey"
        FOREIGN KEY ("productId") REFERENCES "Product"("id")
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ProductVariant_stockQuantity_check"
        CHECK ("stockQuantity" >= 0),
    CONSTRAINT "ProductVariant_reservedQuantity_check"
        CHECK ("reservedQuantity" >= 0),
    CONSTRAINT "ProductVariant_reserved_le_stock_check"
        CHECK ("reservedQuantity" <= "stockQuantity")
);

CREATE UNIQUE INDEX "ProductVariant_productId_colorName_key"
ON "ProductVariant"("productId", "colorName");

CREATE INDEX "ProductVariant_productId_sortOrder_idx"
ON "ProductVariant"("productId", "sortOrder");

-- CartItem variant relation
ALTER TABLE "CartItem"
ADD COLUMN "variantId" TEXT;

ALTER TABLE "CartItem"
ALTER COLUMN "variantId" SET NOT NULL;

ALTER TABLE "CartItem"
ADD CONSTRAINT "CartItem_variantId_fkey"
FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

DROP INDEX IF EXISTS "CartItem_cartId_productId_key";

CREATE UNIQUE INDEX "CartItem_cartId_variantId_key"
ON "CartItem"("cartId", "variantId");

-- OrderItem variant and color snapshot
ALTER TABLE "OrderItem"
ADD COLUMN "variantId" TEXT,
ADD COLUMN "colorName" TEXT,
ADD COLUMN "colorHex" TEXT;

ALTER TABLE "OrderItem"
ALTER COLUMN "variantId" SET NOT NULL,
ALTER COLUMN "colorName" SET NOT NULL;

ALTER TABLE "OrderItem"
ADD CONSTRAINT "OrderItem_variantId_fkey"
FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

DROP INDEX IF EXISTS "OrderItem_orderId_productId_key";

CREATE UNIQUE INDEX "OrderItem_orderId_variantId_key"
ON "OrderItem"("orderId", "variantId");

-- InventoryMovement variant relation
ALTER TABLE "InventoryMovement"
ADD COLUMN "variantId" TEXT;

ALTER TABLE "InventoryMovement"
ALTER COLUMN "variantId" SET NOT NULL;

ALTER TABLE "InventoryMovement"
ADD CONSTRAINT "InventoryMovement_variantId_fkey"
FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "InventoryMovement_variantId_idx"
ON "InventoryMovement"("variantId");

ALTER TABLE "ProductVariant" ENABLE ROW LEVEL SECURITY;
