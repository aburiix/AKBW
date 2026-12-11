-- «Oilam» (oila a'zolari va o'lchamlari) + mijoz byudjeti (4-bosqich)

-- CreateEnum
CREATE TYPE "FamilyRelation" AS ENUM ('SPOUSE', 'CHILD', 'PARENT', 'OTHER');

-- AlterTable
ALTER TABLE "User" ADD COLUMN "budget_tiers" "PriceTier"[] DEFAULT ARRAY[]::"PriceTier"[];

-- CreateTable
CREATE TABLE "FamilyMember" (
    "id" SERIAL NOT NULL,
    "userId" TEXT NOT NULL,
    "is_self" BOOLEAN NOT NULL DEFAULT false,
    "name" TEXT NOT NULL,
    "relation" "FamilyRelation",
    "gender" "ProductGender" NOT NULL,
    "birth_year" INTEGER,
    "birth_month" INTEGER,
    "height_cm" INTEGER,
    "chest_cm" INTEGER,
    "waist_cm" INTEGER,
    "hips_cm" INTEGER,
    "clothing_size" TEXT,
    "shoe_size" TEXT,
    "measured_by" TEXT,
    "measured_at" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FamilyMember_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FamilyMember_userId_idx" ON "FamilyMember"("userId");

-- AddForeignKey
ALTER TABLE "FamilyMember" ADD CONSTRAINT "FamilyMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
