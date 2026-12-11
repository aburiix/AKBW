-- Mahsulot kim uchun: jins va yosh guruhlari
CREATE TYPE "ProductGender" AS ENUM ('FEMALE', 'MALE', 'UNISEX');
CREATE TYPE "AgeGroup" AS ENUM ('BABY', 'TODDLER', 'KID', 'TEEN', 'ADULT');

ALTER TABLE "Products" ADD COLUMN "gender" "ProductGender";
ALTER TABLE "Products" ADD COLUMN "age_groups" "AgeGroup"[] NOT NULL DEFAULT ARRAY[]::"AgeGroup"[];
CREATE INDEX "Products_gender_idx" ON "Products"("gender");

-- Mavjud mahsulotlar: kategoriyasidan (o'zi yoki ota bo'limi, uz nomi) taxmin qilinadi.
-- Qoida utils/audience.util.ts → inferAudience bilan bir xil.
WITH tags AS (
    SELECT cp."B" AS product_id,
           CASE
               WHEN 'Çaqaloqlar' IN (ct.name, pt.name) THEN 'BABY'
               WHEN 'Qizlar' IN (ct.name, pt.name) THEN 'GIRL'
               WHEN 'Öğil bolalar' IN (ct.name, pt.name) THEN 'BOY'
               WHEN 'Ayollar' IN (ct.name, pt.name) THEN 'WOMAN'
               WHEN 'Erkaklar' IN (ct.name, pt.name) THEN 'MAN'
           END AS tag
    FROM "_CategoriesToProducts" cp
    JOIN "Categories" c ON c.id = cp."A"
    LEFT JOIN "CategoryTranslations" ct ON ct."categoryId" = c.id AND ct.lang = 'uz'
    LEFT JOIN "CategoryTranslations" pt ON pt."categoryId" = c."parentId" AND pt.lang = 'uz'
),
agg AS (
    SELECT product_id,
           bool_or(tag IN ('WOMAN', 'GIRL')) AS f,
           bool_or(tag IN ('MAN', 'BOY')) AS m,
           bool_or(tag = 'BABY') AS baby,
           bool_or(tag IN ('GIRL', 'BOY')) AS kid,
           bool_or(tag IN ('WOMAN', 'MAN')) AS adult
    FROM tags
    WHERE tag IS NOT NULL
    GROUP BY product_id
)
UPDATE "Products" p
SET gender = (CASE
                  WHEN agg.f AND agg.m THEN 'UNISEX'
                  WHEN agg.f THEN 'FEMALE'
                  WHEN agg.m THEN 'MALE'
                  ELSE 'UNISEX'
              END)::"ProductGender",
    age_groups = array_remove(ARRAY[
        CASE WHEN agg.baby THEN 'BABY' END,
        CASE WHEN agg.kid THEN 'TODDLER' END,
        CASE WHEN agg.kid THEN 'KID' END,
        CASE WHEN agg.adult THEN 'ADULT' END
    ], NULL)::"AgeGroup"[]
FROM agg
WHERE p.id = agg.product_id;
