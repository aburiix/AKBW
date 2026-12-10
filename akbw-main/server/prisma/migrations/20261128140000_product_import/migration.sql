-- Import: qoralama mahsulotlar, asl narx, import sozlamalari
CREATE TYPE "ProductStatus" AS ENUM ('DRAFT', 'PUBLISHED');
ALTER TABLE "Products" ADD COLUMN "status" "ProductStatus" NOT NULL DEFAULT 'PUBLISHED';
ALTER TABLE "Products" ADD COLUMN "source_price" DOUBLE PRECISION;
ALTER TABLE "Products" ADD COLUMN "source_currency" TEXT;
CREATE INDEX "Products_status_idx" ON "Products"("status");

CREATE TABLE "ImportSettings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "cny_rate" DOUBLE PRECISION NOT NULL DEFAULT 1750,
    "usd_rate" DOUBLE PRECISION NOT NULL DEFAULT 12800,
    "cargo_per_kg" INTEGER NOT NULL DEFAULT 50000,
    "default_weight" DOUBLE PRECISION NOT NULL DEFAULT 0.5,
    "markup_percent" DOUBLE PRECISION NOT NULL DEFAULT 40,
    "round_to" INTEGER NOT NULL DEFAULT 1000,
    "max_images" INTEGER NOT NULL DEFAULT 6,
    "ai_enabled" BOOLEAN NOT NULL DEFAULT true,
    "style_notes" TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ImportSettings_pkey" PRIMARY KEY ("id")
);
