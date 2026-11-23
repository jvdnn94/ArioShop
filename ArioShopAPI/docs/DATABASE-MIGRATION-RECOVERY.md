# ArioShop - Database Migration Recovery

Last updated: 2026-11-22

## 1. Purpose

This document records the current database migration inconsistency
between the local Prisma project and the Supabase database.

This document is the recovery reference for future development sessions.

DO NOT repeat already-applied database changes.

## 2. Environment

- Project: ArioShopAPI
- Database: Supabase PostgreSQL
- Prisma: 7.10.1

## 3. Current Connection Problem

Prisma CLI currently returns:

P1001: Can't reach database server at
[Supabase database host]:5432

Commands tested:

- npx prisma migrate status -> P1001
- npx prisma validate -> SUCCESS

Important:
Schema validation does not prove database connectivity
or migration-history consistency.

Direct Supabase MCP access was available during investigation.

## 4. Confirmed Migration History

The following migrations were confirmed in Supabase
table _prisma_migrations:

1. 20261030135951_init
2. 20261102132854_add_address_model
3. 20261102133336_remove_address_title
4. 20261104144457_remove_returns
5. 20261119143546_add_inventory_reservation

The following migration is NOT recorded in
_prisma_migrations, although its SQL changes
have already been applied to Supabase:

20261120092000_update_coupon_system

## 5. Coupon Migration

Local file:

prisma/migrations/20261120092000_update_coupon_system/migration.sql

Its changes were already applied to Supabase.

Confirmed resulting schema includes:

Coupon:
- maxDiscountAmount
- usedCount
- discountPercent
- validityDays
- minOrderAmount NOT NULL DEFAULT 0
- startsAt NOT NULL
- expiresAt NOT NULL

CouponUsage:
- CouponUsageStatus enum
- RESERVED
- REDEEMED
- RELEASED
- status
- createdAt
- updatedAt
- nullable usedAt

Indexes:
- Coupon_isActive_startsAt_expiresAt_idx
- CouponUsage_couponId_status_idx
- CouponUsage_userId_couponId_idx

IMPORTANT:
Do not execute this migration SQL again.
It must only be reconciled with Prisma migration history.

## 6. SAVED Cart Migration

Local migration file:

prisma/migrations/20261122120000_add_saved_cart/migration.sql

The following changes were already applied directly to Supabase:

- CartStatus enum includes SAVED.
- Partial unique index Cart_one_active_per_user exists.
- Partial unique index Cart_one_saved_per_user exists.

The migration file was created locally to preserve
the change history in Git.

Its SQL must NOT be executed again on Supabase.

### Exact SQL stored in the migration file

```sql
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
```

## 7. Inventory Reservation Migration

Local file:

prisma/migrations/20261119143546_add_inventory_reservation/migration.sql

This migration is already recorded in Supabase.

Changes:
- CartItem.unitPriceAtAddition
- Order.paymentExpiresAt
- Product.reservedQuantity
- CartItemUnavailableReason enum

Do not reapply it.

## 8. Recovery Procedure

Resume ONLY after Prisma can connect to Supabase.

Step 1:
Verify database connectivity:

npx prisma migrate status

Step 2:
Before changing migration history, inspect Supabase:

- Verify Coupon schema and indexes.
- Verify CouponUsage schema and enum.
- Verify CartStatus includes SAVED.
- Verify both partial unique Cart indexes exist.
- Verify _prisma_migrations contents.

Step 3:
Mark the already-applied Coupon migration as applied:

npx prisma migrate resolve --applied 20261120092000_update_coupon_system

Step 4:
Mark the already-applied SAVED migration as applied:

npx prisma migrate resolve --applied 20261122120000_add_saved_cart

IMPORTANT:
These commands record existing changes.
They do not execute the migration SQL.

Only run them after verifying the corresponding database
changes are already present.

Step 5:
Verify migration history:

npx prisma migrate status

Step 6:
Validate schema:

npx prisma validate

Step 7:
Review Git status and commit the migration files
and this recovery document.

## 9. Commands That Must NOT Be Run Before Recovery

Do not run:

- npx prisma migrate dev
- npx prisma migrate deploy
- Any manual re-execution of the Coupon migration SQL
- Any manual re-execution of the SAVED migration SQL

Do not delete or rename existing migration directories.

Do not mark migrations as applied without verifying
the actual database schema first.

## 10. Git Files To Preserve

- prisma/migrations/20261120092000_update_coupon_system/
- prisma/migrations/20261122120000_add_saved_cart/
- docs/DATABASE-MIGRATION-RECOVERY.md

Never commit .env or database credentials.

## 11. Final Objective

The goal is to make local Prisma migration history
and the actual Supabase database schema consistent,
without repeating any already-applied database changes.

After recovery, normal migration development can resume.
