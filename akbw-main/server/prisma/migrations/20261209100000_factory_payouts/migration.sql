-- AKBW → brend to'lovlari (balans = yetkazilgan sotuv − to'langan)
CREATE TABLE "FactoryPayouts" (
    "id" SERIAL NOT NULL,
    "factory_id" INTEGER NOT NULL,
    "amount" INTEGER NOT NULL,
    "note" TEXT,
    "admin_id" INTEGER,
    "admin_name" TEXT,
    "paid_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FactoryPayouts_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "FactoryPayouts_factory_id_paid_at_idx" ON "FactoryPayouts"("factory_id", "paid_at");
ALTER TABLE "FactoryPayouts" ADD CONSTRAINT "FactoryPayouts_factory_id_fkey" FOREIGN KEY ("factory_id") REFERENCES "Factories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
