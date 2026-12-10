-- AKBW komissiyasi: brend balansi = yetkazilgan sotuv − komissiya − to'langan (standart 5%)
ALTER TABLE "Factories" ADD COLUMN "commission_percent" DOUBLE PRECISION NOT NULL DEFAULT 5;

-- Stavka tarixi: mahsulot qo'shilgan kundagi stavka qo'llanadi (shartnoma 5.8–5.9)
CREATE TABLE "FactoryCommissionRates" (
    "id" SERIAL NOT NULL,
    "factory_id" INTEGER NOT NULL,
    "percent" DOUBLE PRECISION NOT NULL,
    "effective_from" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "admin_name" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FactoryCommissionRates_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "FactoryCommissionRates_factory_id_effective_from_idx" ON "FactoryCommissionRates"("factory_id", "effective_from");
ALTER TABLE "FactoryCommissionRates" ADD CONSTRAINT "FactoryCommissionRates_factory_id_fkey" FOREIGN KEY ("factory_id") REFERENCES "Factories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Mavjud brendlar: boshlang'ich stavka (5%) — barcha mavjud mahsulotlarga
INSERT INTO "FactoryCommissionRates" ("factory_id", "percent", "effective_from", "admin_name")
SELECT "id", "commission_percent", TIMESTAMP '1970-01-01 00:00:00', 'boshlang''ich' FROM "Factories";
