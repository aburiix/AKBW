-- Brendlar (Factories) o'zi ro'yxatdan o'tadi: admin tasdiqlaguncha PENDING.
-- Mavjud brendlar ACTIVE bo'lib qoladi (DEFAULT).
CREATE TYPE "FactoryStatus" AS ENUM ('PENDING', 'ACTIVE', 'REJECTED', 'BLOCKED');
ALTER TABLE "Factories" ADD COLUMN "status" "FactoryStatus" NOT NULL DEFAULT 'ACTIVE';
ALTER TABLE "Factories" ADD COLUMN "reject_reason" TEXT;
CREATE INDEX "Factories_status_idx" ON "Factories"("status");
