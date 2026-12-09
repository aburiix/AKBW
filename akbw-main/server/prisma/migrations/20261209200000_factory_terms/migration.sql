-- Ro'yxatda oferta (hamkorlik shartlari) akseptining isboti
ALTER TABLE "Factories" ADD COLUMN "terms_accepted_at" TIMESTAMP(3);
ALTER TABLE "Factories" ADD COLUMN "terms_version" TEXT;
ALTER TABLE "Factories" ADD COLUMN "terms_accepted_ip" TEXT;
