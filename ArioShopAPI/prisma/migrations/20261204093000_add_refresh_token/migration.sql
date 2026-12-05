CREATE TABLE "RefreshToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "familyId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "familyExpiresAt" TIMESTAMP(3) NOT NULL,
    "replacedByTokenId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RefreshToken_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "RefreshToken_tokenHash_key"
ON "RefreshToken"("tokenHash");

CREATE UNIQUE INDEX "RefreshToken_replacedByTokenId_key"
ON "RefreshToken"("replacedByTokenId");

CREATE INDEX "RefreshToken_userId_familyId_idx"
ON "RefreshToken"("userId", "familyId");

CREATE INDEX "RefreshToken_expiresAt_idx"
ON "RefreshToken"("expiresAt");

ALTER TABLE "RefreshToken"
ADD CONSTRAINT "RefreshToken_replacedByTokenId_fkey"
FOREIGN KEY ("replacedByTokenId")
REFERENCES "RefreshToken"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "RefreshToken"
ADD CONSTRAINT "RefreshToken_userId_fkey"
FOREIGN KEY ("userId")
REFERENCES "User"("id")
ON DELETE CASCADE ON UPDATE CASCADE;