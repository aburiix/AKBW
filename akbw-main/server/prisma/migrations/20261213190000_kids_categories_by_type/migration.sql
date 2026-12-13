-- «Bolalar» bo'limi: Çaqaloqlar / Qizlar / Öğil bolalar → kiyim turi böyiça (Ayollar/Erkaklar kabi).
-- Qiz/öğil va yosh endi filtr bilan ajratiladi (Products.gender, Products.age_groups — öziniki saqlanadi).

-- 1) Yangi kategoriyalar (uz / ru / en)
CREATE TEMP TABLE kid_new (ord INT, uz TEXT, ru TEXT, en TEXT);
INSERT INTO kid_new VALUES
    (1,  'Bodi va kombinezonlar', 'Боди и комбинезоны', 'Bodysuits & Rompers'),
    (2,  'Futbolka va toplar', 'Футболки и топы', 'T-shirts & Tops'),
    (3,  'Köylaklar', 'Платья', 'Dresses'),
    (4,  'Köylak va bluzkalar', 'Рубашки и блузки', 'Shirts & Blouses'),
    (5,  'Şimlar va jinsilar', 'Брюки и джинсы', 'Trousers & Jeans'),
    (6,  'Şorti va yubkalar', 'Шорты и юбки', 'Shorts & Skirts'),
    (7,  'Kostyum va töplamlar', 'Костюмы и комплекты', 'Suits & Sets'),
    (8,  'Hudi va sviterlar', 'Худи и свитеры', 'Hoodies & Sweaters'),
    (9,  'Ustki kiyim', 'Верхняя одежда', 'Outerwear'),
    (10, 'Sport kiyim', 'Спортивная одежда', 'Sportswear'),
    (11, 'Uy kiyimi va pijamalar', 'Домашняя одежда и пижамы', 'Loungewear & Pyjamas'),
    (12, 'Ichki kiyim', 'Нижнее бельё', 'Underwear');

CREATE TEMP TABLE kid_parent AS
SELECT c.id FROM "Categories" c
JOIN "CategoryTranslations" t ON t."categoryId" = c.id AND t.lang = 'uz' AND t.name = 'Bolalar'
WHERE c."parentId" IS NULL
LIMIT 1;

CREATE TEMP TABLE kid_ids (ord INT, id INT);
DO $$
DECLARE r RECORD; pid INT; nid INT;
BEGIN
    SELECT id INTO pid FROM kid_parent;
    IF pid IS NULL THEN RETURN; END IF;  -- bo'sh baza (test) — hech narsa qilinmaydi
    FOR r IN SELECT * FROM kid_new ORDER BY ord LOOP
        -- takror ishga tushsa — bor kategoriya qayta yaratilmaydi
        SELECT c.id INTO nid FROM "Categories" c
        JOIN "CategoryTranslations" t ON t."categoryId" = c.id AND t.lang = 'uz' AND t.name = r.uz
        WHERE c."parentId" = pid LIMIT 1;
        IF nid IS NULL THEN
            INSERT INTO "Categories" ("parentId", "createdAt", "updatedAt") VALUES (pid, now(), now()) RETURNING id INTO nid;
            INSERT INTO "CategoryTranslations" (name, lang, "categoryId", "createdAt", "updatedAt") VALUES
                (r.uz, 'uz', nid, now(), now()), (r.ru, 'ru', nid, now(), now()), (r.en, 'en', nid, now(), now());
        END IF;
        INSERT INTO kid_ids VALUES (r.ord, nid);
    END LOOP;
END $$;

-- 2) Eski kategoriyalar (Çaqaloqlar / Qizlar / Öğil bolalar)
CREATE TEMP TABLE kid_old AS
SELECT c.id FROM "Categories" c
JOIN kid_parent p ON c."parentId" = p.id
JOIN "CategoryTranslations" t ON t."categoryId" = c.id AND t.lang = 'uz'
WHERE t.name IN ('Çaqaloqlar', 'Qizlar', 'Öğil bolalar');

-- 3) Ulardagi mahsulotlarni nomiga qarab yangi turga ötkaziş (topilmasa — «Kostyum va töplamlar»)
CREATE TEMP TABLE kid_move AS
SELECT DISTINCT cp."B" AS product_id,
       (SELECT k.id FROM kid_ids k WHERE k.ord = (
            CASE
                WHEN lower(pt.name) ~ '(bodi|kombinezon|polzunok|çaqaloq|chaqaloq)' THEN 1
                WHEN lower(pt.name) ~ '(futbolka|top)' THEN 2
                WHEN lower(pt.name) ~ '(sarafan|platye|köylakça)' THEN 3
                WHEN lower(pt.name) ~ '(köylak|koylak|bluzka|rubaşka)' THEN 4
                WHEN lower(pt.name) ~ '(şim|shim|jinsi|bryuk)' THEN 5
                WHEN lower(pt.name) ~ '(şorti|shorti|yubka)' THEN 6
                WHEN lower(pt.name) ~ '(hudi|sviter|svitşot|kardigan)' THEN 8
                WHEN lower(pt.name) ~ '(kurtka|palto|kurtka|jilet|pufer)' THEN 9
                WHEN lower(pt.name) ~ '(sport)' THEN 10
                WHEN lower(pt.name) ~ '(pijama|uy kiyim)' THEN 11
                ELSE 7
            END)) AS new_cat
FROM "_CategoriesToProducts" cp
JOIN kid_old o ON o.id = cp."A"
LEFT JOIN "ProductTranslations" pt ON pt."productId" = cp."B" AND pt.lang = 'uz';

INSERT INTO "_CategoriesToProducts" ("A", "B")
SELECT DISTINCT new_cat, product_id FROM kid_move WHERE new_cat IS NOT NULL
ON CONFLICT DO NOTHING;

-- 4) Eskilarini olib taşlaş (uslub rasmlari ota bo'limga ötadi)
DELETE FROM "_CategoriesToProducts" WHERE "A" IN (SELECT id FROM kid_old);
UPDATE "Styles" SET "categoryId" = (SELECT id FROM kid_parent) WHERE "categoryId" IN (SELECT id FROM kid_old);
DELETE FROM "CategoryTranslations" WHERE "categoryId" IN (SELECT id FROM kid_old);
DELETE FROM "Categories" WHERE id IN (SELECT id FROM kid_old);

DROP TABLE kid_move, kid_old, kid_ids, kid_parent, kid_new;
