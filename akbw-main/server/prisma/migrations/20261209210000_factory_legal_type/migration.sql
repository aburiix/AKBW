-- Ro'yxat huquqiy shakl bo'yicha: MChJ / YATT / jismoniy shaxs
CREATE TYPE "LegalType" AS ENUM ('MCHJ', 'YATT', 'JISMONIY');
ALTER TABLE "Factories" ADD COLUMN "legal_type" "LegalType";
ALTER TABLE "Factories" ADD COLUMN "legal_name" TEXT;
ALTER TABLE "Factories" ADD COLUMN "director_name" TEXT;
