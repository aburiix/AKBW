-- «Xabarchi»: brend HST Telegram botga link orqali ulanadi; kabinetda xabarlar
ALTER TABLE "Factories" ADD COLUMN "tg_link_code" TEXT;
CREATE UNIQUE INDEX "Factories_tg_link_code_key" ON "Factories"("tg_link_code");
ALTER TABLE "Workers" ADD COLUMN "tg_username" TEXT;

CREATE TABLE "FactoryNotifications" (
    "id" SERIAL NOT NULL,
    "factory_id" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "link" TEXT,
    "read_at" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FactoryNotifications_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "FactoryNotifications_factory_id_read_at_idx" ON "FactoryNotifications"("factory_id", "read_at");
ALTER TABLE "FactoryNotifications" ADD CONSTRAINT "FactoryNotifications_factory_id_fkey" FOREIGN KEY ("factory_id") REFERENCES "Factories"("id") ON DELETE CASCADE ON UPDATE CASCADE;
