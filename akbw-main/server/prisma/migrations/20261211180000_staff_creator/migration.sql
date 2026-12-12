-- Xodimni kim qöşgani: Menejer öz Ishçilarini boshqaradi (huquqlari Menejernikidan oşmaydi)
ALTER TABLE "Admins" ADD COLUMN "createdById" INTEGER;
CREATE INDEX "Admins_createdById_idx" ON "Admins"("createdById");
ALTER TABLE "Admins" ADD CONSTRAINT "Admins_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Admins"("id") ON DELETE SET NULL ON UPDATE CASCADE;
