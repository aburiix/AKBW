-- Qoldiq: sotuvchi o'lcham × rang bo'yicha kiritadi, sotilgani buyurtmalardan hisoblanadi
CREATE TABLE "ProductStock" (
    "id" SERIAL NOT NULL,
    "productId" INTEGER NOT NULL,
    "sizeId" INTEGER,
    "colorId" INTEGER,
    "quantity" INTEGER NOT NULL,
    "set_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProductStock_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ProductStock_productId_sizeId_colorId_key" ON "ProductStock"("productId", "sizeId", "colorId");
CREATE INDEX "ProductStock_productId_idx" ON "ProductStock"("productId");
ALTER TABLE "ProductStock" ADD CONSTRAINT "ProductStock_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
