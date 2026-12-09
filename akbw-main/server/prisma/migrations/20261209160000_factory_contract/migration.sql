-- Ro'yxat: login-parol SMS bilan; verifikatsiya = komissiya shartnomasi (Didox)
ALTER TABLE "Factories" ADD COLUMN "credentials_sent_at" TIMESTAMP(3);
ALTER TABLE "Factories" ADD COLUMN "contract_signed_at" TIMESTAMP(3);
ALTER TABLE "Factories" ADD COLUMN "contract_number" TEXT;
ALTER TABLE "Factories" ADD COLUMN "contract_requested_at" TIMESTAMP(3);
