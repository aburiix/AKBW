-- Jismoniy shaxs: o'zini o'zi band maqomi, pasport xeshi, shaxsga doir ma'lumotlarga rozilik
ALTER TABLE "Factories" ADD COLUMN "passport_hash" TEXT;
ALTER TABLE "Factories" ADD COLUMN "self_employed" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Factories" ADD COLUMN "pd_consent_at" TIMESTAMP(3);
ALTER TABLE "Factories" ADD COLUMN "passport_consent_at" TIMESTAMP(3);
CREATE INDEX "Factories_passport_hash_idx" ON "Factories"("passport_hash");
