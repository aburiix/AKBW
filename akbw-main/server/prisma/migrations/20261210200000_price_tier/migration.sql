-- Narx toifasi: Arzon / O'rta / Premium — kategoriya chegaralaridan avtomatik
CREATE TYPE "PriceTier" AS ENUM ('BUDGET', 'MID', 'PREMIUM');

ALTER TABLE "Categories" ADD COLUMN "tier_mid_from" INTEGER;
ALTER TABLE "Categories" ADD COLUMN "tier_premium_from" INTEGER;
ALTER TABLE "Products" ADD COLUMN "price_tier" "PriceTier";
CREATE INDEX "Products_price_tier_idx" ON "Products"("price_tier");

-- Boshlang'ich chegaralar (so'm, admin → Kategoriyalar → «Narx toifalari» da o'zgartiriladi).
-- parent NULL — bo'lim (ichidagi kategoriyalar meros oladi); nom — uz (yangi alifbo).
WITH d(parent, name, mid, premium) AS (
    VALUES
        (NULL, 'Ayollar', 250000, 900000),
        (NULL, 'Erkaklar', 250000, 900000),
        (NULL, 'Bolalar', 100000, 400000),
        (NULL, 'Poyabzal', 300000, 1200000),
        (NULL, 'Aksessuarlar', 100000, 500000),
        ('Ayollar', 'Köylaklar', 300000, 1200000),
        ('Ayollar', 'Futbolka va toplar', 120000, 400000),
        ('Ayollar', 'Bluzka va rubaşkalar', 200000, 700000),
        ('Ayollar', 'Yubkalar', 200000, 700000),
        ('Ayollar', 'Kostyumlar', 600000, 2500000),
        ('Ayollar', 'Ustki kiyim', 600000, 2500000),
        ('Ayollar', 'Uy kiyimi', 150000, 500000),
        ('Ayollar', 'Ichki kiyim', 80000, 300000),
        ('Erkaklar', 'Futbolka va polo', 120000, 400000),
        ('Erkaklar', 'Köylaklar', 200000, 700000),
        ('Erkaklar', 'Şortilar', 150000, 500000),
        ('Erkaklar', 'Kostyumlar', 600000, 2500000),
        ('Erkaklar', 'Ustki kiyim', 600000, 2500000),
        ('Erkaklar', 'Ichki kiyim', 80000, 300000),
        ('Bolalar', 'Çaqaloqlar', 80000, 300000),
        ('Poyabzal', 'Krossovkalar', 350000, 1500000),
        ('Poyabzal', 'Şippak va sandallar', 120000, 400000),
        ('Aksessuarlar', 'Sumkalar', 250000, 1500000),
        ('Aksessuarlar', 'Taqinçoqlar', 100000, 600000)
)
UPDATE "Categories" c
SET "tier_mid_from" = d.mid, "tier_premium_from" = d.premium
FROM d
JOIN "CategoryTranslations" ct ON ct.lang = 'uz' AND ct.name = d.name
WHERE ct."categoryId" = c.id
  AND (
      (d.parent IS NULL AND c."parentId" IS NULL)
      OR (d.parent IS NOT NULL AND EXISTS (
          SELECT 1 FROM "CategoryTranslations" pt
          WHERE pt."categoryId" = c."parentId" AND pt.lang = 'uz' AND pt.name = d.parent
      ))
  );

-- Mavjud mahsulotlar. Qoida utils/priceTier.util.ts bilan bir xil:
-- mahsulot kategoriyalaridan id bo'yicha birinchisi (chegarasi o'zida yoki ota bo'limida bo'lgan),
-- har bir chegara alohida: o'zi → ota → standart (200 000 / 800 000); narx — chegirmasiz.
WITH eff AS (
    SELECT cp."B" AS product_id, c.id AS category_id,
           COALESCE(c."tier_mid_from", p."tier_mid_from") AS mid,
           COALESCE(c."tier_premium_from", p."tier_premium_from") AS premium
    FROM "_CategoriesToProducts" cp
    JOIN "Categories" c ON c.id = cp."A"
    LEFT JOIN "Categories" p ON p.id = c."parentId"
),
pick AS (
    SELECT DISTINCT ON (product_id) product_id, mid, premium
    FROM eff
    WHERE mid IS NOT NULL OR premium IS NOT NULL
    ORDER BY product_id, category_id
)
UPDATE "Products" pr
SET price_tier = (CASE
                      WHEN pr.price < COALESCE(pick.mid, 200000) THEN 'BUDGET'
                      WHEN pr.price < COALESCE(pick.premium, 800000) THEN 'MID'
                      ELSE 'PREMIUM'
                  END)::"PriceTier"
FROM "Products" p2
LEFT JOIN pick ON pick.product_id = p2.id
WHERE pr.id = p2.id;
