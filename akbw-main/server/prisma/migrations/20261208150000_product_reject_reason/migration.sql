-- Brend (Factories) o'z mahsulotini kabinetdan qo'shadi: DRAFT → admin tasdiqlaydi yoki sabab bilan rad etadi.
ALTER TABLE "Products" ADD COLUMN "reject_reason" TEXT;
