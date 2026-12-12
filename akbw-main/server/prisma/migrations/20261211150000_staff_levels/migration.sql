-- Xodim darajalari: Direktor / Menejer / Ishchi + avtomatik login + bölim ruxsatlari
CREATE TYPE "AdminLevel" AS ENUM ('DIRECTOR', 'MANAGER', 'WORKER');

-- Mavjud adminlar ish to'xtamasligi uchun Direktor bo'ladi; yangilari standart bo'yicha Ishchi
ALTER TABLE "Admins" ADD COLUMN "level" "AdminLevel" NOT NULL DEFAULT 'DIRECTOR';
ALTER TABLE "Admins" ALTER COLUMN "level" SET DEFAULT 'WORKER';
ALTER TABLE "Admins" ADD COLUMN "login" TEXT;
ALTER TABLE "Admins" ADD COLUMN "permissions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

CREATE UNIQUE INDEX "Admins_login_key" ON "Admins"("login");
