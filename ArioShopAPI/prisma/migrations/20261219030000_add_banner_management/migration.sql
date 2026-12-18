CREATE TABLE "Banner" (
    "id" TEXT NOT NULL,
    "title" TEXT,
    "description" TEXT,
    "desktopImageUrl" TEXT NOT NULL,
    "desktopImageFileId" TEXT NOT NULL,
    "mobileImageUrl" TEXT,
    "mobileImageFileId" TEXT,
    "altText" TEXT,
    "buttonText" TEXT,
    "link" TEXT,
    "placement" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "categoryId" TEXT,
    "startAt" TIMESTAMP(3),
    "endAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Banner_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Banner_categoryId_fkey"
        FOREIGN KEY ("categoryId") REFERENCES "Category"("id")
        ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "Banner_placement_isActive_sortOrder_idx"
ON "Banner"("placement", "isActive", "sortOrder");

CREATE INDEX "Banner_categoryId_idx"
ON "Banner"("categoryId");

CREATE INDEX "Banner_startAt_endAt_idx"
ON "Banner"("startAt", "endAt");
ALTER TABLE "Banner" ENABLE ROW LEVEL SECURITY;
