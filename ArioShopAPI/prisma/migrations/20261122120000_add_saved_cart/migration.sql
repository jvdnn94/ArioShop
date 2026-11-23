-- Add SAVED cart status
ALTER TYPE "CartStatus" ADD VALUE 'SAVED';

-- Ensure one ACTIVE cart per user
CREATE UNIQUE INDEX "Cart_one_active_per_user"
ON "Cart" ("userId")
WHERE "status" = 'ACTIVE';

-- Ensure one SAVED cart per user
CREATE UNIQUE INDEX "Cart_one_saved_per_user"
ON "Cart" ("userId")
WHERE "status" = 'SAVED';
