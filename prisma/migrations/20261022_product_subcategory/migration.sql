-- Subcategories stay on the product so the existing 11 departments keep their slugs.
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "subcategory" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "subcategorySlug" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "features" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

CREATE INDEX IF NOT EXISTS "Product_subcategorySlug_idx" ON "Product"("subcategorySlug");
