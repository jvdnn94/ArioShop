CREATE TYPE "SpecificationDataType" AS ENUM ('TEXT', 'NUMBER', 'BOOLEAN', 'SELECT');

CREATE TABLE "SpecificationTemplate" (
    "id" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SpecificationTemplate_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "SpecificationTemplate_categoryId_fkey"
        FOREIGN KEY ("categoryId") REFERENCES "Category"("id")
        ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "SpecificationField" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "groupName" TEXT NOT NULL,
    "dataType" "SpecificationDataType" NOT NULL,
    "unit" TEXT,
    "options" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "isRequired" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SpecificationField_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "SpecificationField_templateId_fkey"
        FOREIGN KEY ("templateId") REFERENCES "SpecificationTemplate"("id")
        ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "ProductSpecification" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "fieldId" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ProductSpecification_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ProductSpecification_productId_fkey"
        FOREIGN KEY ("productId") REFERENCES "Product"("id")
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ProductSpecification_fieldId_fkey"
        FOREIGN KEY ("fieldId") REFERENCES "SpecificationField"("id")
        ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "SpecificationTemplate_categoryId_key"
    ON "SpecificationTemplate"("categoryId");

CREATE UNIQUE INDEX "SpecificationField_templateId_key"
    ON "SpecificationField"("templateId", "key");

CREATE INDEX "SpecificationField_templateId_sortOrder_idx"
    ON "SpecificationField"("templateId", "sortOrder");

CREATE UNIQUE INDEX "ProductSpecification_productId_fieldId_key"
    ON "ProductSpecification"("productId", "fieldId");

CREATE INDEX "ProductSpecification_fieldId_idx"
    ON "ProductSpecification"("fieldId");
