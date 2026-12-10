// 10 ta TEST brend (hamkor) va 50 ta mahsulot qo'shadi. --clean bilan hammasini o'chiradi.
// Server konteyneri ichida ishlaydi:
//   docker compose cp seed/test-brands.mjs server:/app/test-brands.mjs
//   docker compose exec -T server node /app/test-brands.mjs [--clean]
// Belgilar: brend login "test_brand_NN", mahsulot actual_product_link = "TEST_BRAND_SEED".
// Brendlarning paroli tasodifiy va hech qayerda ko'rsatilmaydi (kabinetga kirib bo'lmaydi).
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { prisma } from "/app/dist/db/client.js";

const MARK = "TEST_BRAND_SEED";
const LOGIN = "test_brand_";
const img = (id) => `https://images.unsplash.com/photo-${id}?w=900&q=75&auto=format&fit=crop`;

// rasm id'lari (images.unsplash.com — next.config da ruxsat etilgan)
const I = {
  0: "1521572163474-6864f9cf17ab", 1: "1503341504253-dff4815485f1", 2: "1434389677669-e08b4cac3105",
  3: "1490481651871-ab68de25d43d", 4: "1529139574466-a303027c1d8b", 5: "1515886657613-9f3515b0c78f",
  6: "1483985988355-763728e1935b", 7: "1556905055-8f358a7a47b2", 8: "1542272604-787c3835535d",
  9: "1551028719-00167b16eac5", 10: "1591047139829-d91aecb6caea", 11: "1562157873-818bc0726f68",
  12: "1576566588028-4147f3842f27", 13: "1618354691373-d851c5c3a990", 14: "1620799140408-edc6dcb6d633",
  15: "1594633312681-425c7b97ccd1", 16: "1595777457583-95e059d581b8", 17: "1572804013309-59a88b7e92f1",
  18: "1539008835657-9e8e9680c956", 19: "1585487000160-6ebcfceb0d03", 20: "1624378439575-d8705ad7ae80",
  21: "1583743814966-8936f5b7be1a", 22: "1586790170083-2f9ceadc732d", 23: "1598033129183-c4f50c736f10",
  24: "1604176354204-9268737828e4", 25: "1544441893-675973e31985", 26: "1520975954732-35dd22299614",
  27: "1475178626620-a4d074967452", 28: "1509631179647-0177331693ae", 29: "1496747611176-843222e1e57c",
  30: "1485968579580-b6d095142e6e", 31: "1600185365483-26d7a4cc7519", 32: "1542291026-7eec264c27ff",
  33: "1606107557195-0e29a4b5b4aa", 34: "1549298916-b41d501d3772", 35: "1525507119028-ed4c629a60a3",
  36: "1611312449408-fcece27cdbb7", 38: "1617137968427-85924c800a22", 39: "1593030761757-71fae45fa0e7",
  40: "1516762689617-e1cffcef479d", 41: "1578587018452-892bacefd3f2", 42: "1503944583220-79d8926ad5e2",
  43: "1519238263530-99bdd11df2ea", 44: "1522771930-78848d9293e8", 45: "1471286174890-9c112ffca5b4",
  47: "1584370848010-d7fe6bc767ec", 48: "1607345366928-199ea26cfe3e",
};

// o'lcham guruhlari (bazadagi standart nomlar)
const CLOTH = ["S", "M", "L", "XL"];
const WOMEN = ["XS", "S", "M", "L"];
const SHOES = ["39", "40", "41", "42", "43"];
const JEANS = ["28", "29", "30", "31", "32", "33"];
const KIDS = ["Yagona ölçam"];

// [rasm, kategoriya id, narx, o'lchamlar, ranglar, uz, ru, en]
const BRANDS = [
  {
    name: "Urban Tash", since: 260, desc: ["Köça uslubi: oversize futbolka, hudi va kurtkalar. Toşkentda tikiladi.", "Уличный стиль: оверсайз футболки, худи и куртки. Шьётся в Ташкенте.", "Streetwear: oversize tees, hoodies and jackets. Made in Tashkent."],
    items: [
      [1, 50, 149000, CLOTH, ["Qora"], "Oversize futbolka «Tash»", "Оверсайз футболка «Tash»", "Oversize tee «Tash»"],
      [12, 50, 169000, CLOTH, ["Oq"], "Grafik futbolka Original", "Футболка с принтом Original", "Graphic tee Original"],
      [14, 52, 259000, CLOTH, ["Oq", "Kulrang"], "Svitşot Basic", "Свитшот Basic", "Basic sweatshirt"],
      [21, 50, 139000, CLOTH, ["Qora"], "Futbolka Street", "Футболка Street", "Street tee"],
      [26, 58, 890000, CLOTH, ["Qora"], "Teri kurtka Rider", "Кожаная куртка Rider", "Rider leather jacket"],
    ],
  },
  {
    name: "Samarqand Silk", since: 300, desc: ["Ipak va adras: qöl mehnati, zamonaviy kesim.", "Шёлк и адрас: ручная работа, современный крой.", "Silk and adras: handmade, modern cut."],
    items: [
      [16, 36, 690000, WOMEN, ["Qizil"], "Adras köylak «Lola»", "Платье из адраса «Лола»", "Adras dress «Lola»"],
      [17, 36, 750000, WOMEN, ["Qizil"], "Ipak köylak «Anor»", "Шёлковое платье «Анор»", "Silk dress «Anor»"],
      [18, 36, 590000, WOMEN, ["Oç kök"], "Yozgi ipak köylak", "Летнее шёлковое платье", "Summer silk dress"],
      [19, 36, 520000, WOMEN, ["Bordo"], "Klassik köylak", "Классическое платье", "Classic dress"],
      [29, 36, 640000, WOMEN, ["Köp rangli"], "Gulli ipak köylak", "Шёлковое платье в цветы", "Floral silk dress"],
    ],
  },
  {
    name: "KIP Wear", since: 280, desc: ["Har kungi kiyimlar: sifatli paxta, oddiy va qulay biçim.", "Одежда на каждый день: качественный хлопок, простой и удобный крой.", "Everyday wear: quality cotton, simple comfortable cut."],
    items: [
      [0, 50, 99000, CLOTH, ["Oq"], "Paxta futbolka", "Хлопковая футболка", "Cotton tee"],
      [22, 50, 109000, CLOTH, ["Oq"], "Futbolka Classic", "Футболка Classic", "Classic tee"],
      [11, 50, 279000, CLOTH, ["Köp rangli"], "Futbolka — 3 talik töplam", "Футболки — набор из 3", "Tee 3-pack"],
      [13, 50, 119000, CLOTH, ["Qora"], "Futbolka Logo", "Футболка Logo", "Logo tee"],
      [23, 51, 229000, CLOTH, ["Oq"], "Klassik köylak", "Классическая рубашка", "Classic shirt"],
    ],
  },
  {
    name: "Gulnora Style", since: 200, desc: ["Ayollar uçun kundalik va bayramona kiyimlar.", "Повседневная и праздничная женская одежда.", "Everyday and festive womenswear."],
    items: [
      [4, 37, 159000, WOMEN, ["Qizil"], "Top «Ruby»", "Топ «Ruby»", "Top «Ruby»"],
      [6, 45, 980000, WOMEN, ["Bordo"], "Ayollar paltosi", "Женское пальто", "Women's coat"],
      [30, 45, 890000, WOMEN, ["Töq kök"], "Katak palto", "Пальто в клетку", "Check coat"],
      [41, 39, 289000, WOMEN, ["Töq sariq"], "Sviter «Autumn»", "Свитер «Autumn»", "Sweater «Autumn»"],
      [2, 39, 249000, WOMEN, ["Qaymoq"], "Töqilgan pončo", "Вязаное пончо", "Knitted poncho"],
    ],
  },
  {
    name: "Nomad Atelier", since: 120, desc: ["Erkaklar uçun klassik kostyumlar, köylaklar va kurtkalar.", "Классические мужские костюмы, рубашки и куртки.", "Classic menswear: suits, shirts and jackets."],
    items: [
      [38, 57, 1490000, ["48", "50", "52", "54"], ["Kök"], "Kostyum Slim", "Костюм Slim", "Slim suit"],
      [48, 51, 259000, CLOTH, ["Köp rangli"], "Katak köylak", "Рубашка в клетку", "Check shirt"],
      [39, 54, 329000, ["30", "31", "32", "33", "34"], ["Bej"], "Klassik şim", "Классические брюки", "Classic trousers"],
      [9, 58, 1190000, CLOTH, ["Qora"], "Teri kurtka", "Кожаная куртка", "Leather jacket"],
      [36, 58, 590000, CLOTH, ["Kök"], "Jinsi kurtka", "Джинсовая куртка", "Denim jacket"],
    ],
  },
  {
    name: "Lola Kids", since: 230, desc: ["Bolalar kiyimlari — 1 yoşdan 12 yoşgaça.", "Детская одежда — от 1 до 12 лет.", "Kids' clothing — ages 1 to 12."],
    items: [
      [35, 62, 219000, KIDS, ["Köp rangli"], "Qizlar uçun töplam", "Комплект для девочек", "Girls' set"],
      [42, 63, 189000, KIDS, ["Köp rangli"], "Bolalar kundalik kiyimi", "Детская повседневная одежда", "Kids' casual wear"],
      [43, 63, 259000, KIDS, ["Kök"], "Öğil bola kostyumi", "Костюм для мальчика", "Boys' suit"],
      [44, 64, 179000, KIDS, ["Kulrang"], "Çaqaloq kombinezoni", "Комбинезон для малыша", "Baby jumpsuit"],
      [45, 63, 79000, KIDS, ["Qizil"], "Bolalar futbolkasi", "Детская футболка", "Kids' tee"],
    ],
  },
  {
    name: "Bek Denim", since: 90, desc: ["Jinsi şimlar va kurtkalar — 12 xil biçim.", "Джинсы и куртки — 12 фасонов.", "Jeans and jackets — 12 fits."],
    items: [
      [8, 55, 389000, JEANS, ["Kök"], "Jinsi şim Straight", "Джинсы Straight", "Straight jeans"],
      [20, 55, 369000, JEANS, ["Qora"], "Jinsi şim Slim", "Джинсы Slim", "Slim jeans"],
      [24, 42, 349000, JEANS, ["Kök"], "Jinsi şim Mom", "Джинсы Mom", "Mom jeans"],
      [27, 42, 329000, JEANS, ["Oç kök"], "Jinsi şim Skinny", "Джинсы Skinny", "Skinny jeans"],
      [47, 42, 339000, JEANS, ["Oç kök"], "Jinsi şim Light", "Джинсы Light", "Light jeans"],
    ],
  },
  {
    name: "Pamir Outdoor", since: 60, desc: ["Tog' va sayohat uçun issiq, qulay kiyimlar.", "Тёплая удобная одежда для гор и путешествий.", "Warm, comfortable gear for mountains and travel."],
    items: [
      [10, 58, 590000, CLOTH, ["Jigarrang"], "Bomber kurtka", "Куртка-бомбер", "Bomber jacket"],
      [5, 46, 450000, WOMEN, ["Sariq"], "Sport kostyum", "Спортивный костюм", "Tracksuit"],
      [15, 46, 229000, WOMEN, ["Puşti"], "Jogger şim", "Джоггеры", "Joggers"],
      [7, 55, 359000, JEANS, ["Kök"], "Jinsi şim Outdoor", "Джинсы Outdoor", "Outdoor jeans"],
      [40, 45, 690000, WOMEN, ["Bej"], "Kuzgi töplam", "Осенний комплект", "Autumn set"],
    ],
  },
  {
    name: "Step Sneakers", since: 150, desc: ["Krossovkalar: kundalik, yugurish va sport uçun.", "Кроссовки для города, бега и спорта.", "Sneakers for everyday, running and sport."],
    items: [
      [25, 66, 490000, SHOES, ["Oq"], "Krossovka Classic", "Кроссовки Classic", "Classic sneakers"],
      [31, 66, 690000, SHOES, ["Oq", "Töq sariq"], "Krossovka Air", "Кроссовки Air", "Air sneakers"],
      [32, 66, 590000, SHOES, ["Qizil"], "Yugurish krossovkasi", "Беговые кроссовки", "Running sneakers"],
      [33, 66, 560000, SHOES, ["Yaşil"], "Krossovka Lime", "Кроссовки Lime", "Lime sneakers"],
      [34, 66, 520000, SHOES, ["Jigarrang"], "Krossovka Suede", "Замшевые кроссовки", "Suede sneakers"],
    ],
  },
  {
    name: "Şirin Çöl", since: 30, desc: ["Milliy naqşlar zamonaviy liboslarda.", "Национальные узоры в современной одежде.", "National patterns in modern clothing."],
    items: [
      [28, 41, 279000, WOMEN, ["Köp rangli"], "Çiziqli keng şim", "Широкие брюки в полоску", "Wide striped trousers"],
      [29, 36, 610000, WOMEN, ["Köp rangli"], "Naqşli köylak", "Платье с узором", "Patterned dress"],
      [3, 38, 199000, WOMEN, ["Bej"], "Ayollar bluzkasi", "Женская блузка", "Women's blouse"],
      [4, 37, 169000, WOMEN, ["Qizil"], "Naqşli top", "Топ с узором", "Patterned top"],
      [2, 39, 269000, WOMEN, ["Qaymoq"], "Naqşli pončo", "Пончо с узором", "Patterned poncho"],
    ],
  },
];

async function clean() {
  const products = await prisma.products.findMany({
    where: { actual_product_link: MARK },
    select: { id: true, _count: { select: { orderItems: true } } },
  });
  const free = products.filter((p) => p._count.orderItems === 0).map((p) => p.id);
  const ordered = products.filter((p) => p._count.orderItems > 0).map((p) => p.id);
  if (free.length) {
    await prisma.reviews.deleteMany({ where: { product_id: { in: free } } }).catch(() => {});
    await prisma.productTranslations.deleteMany({ where: { productId: { in: free } } });
    await prisma.products.deleteMany({ where: { id: { in: free } } });
  }
  // buyurtmasi bor mahsulot o'chirilmaydi — saytdan yashiriladi
  if (ordered.length) await prisma.products.updateMany({ where: { id: { in: ordered } }, data: { status: "DRAFT" } });

  const factories = await prisma.factories.findMany({ where: { login: { startsWith: LOGIN } }, select: { id: true } });
  let removed = 0;
  for (const { id } of factories) {
    const left = await prisma.products.count({ where: { factory_id: id } });
    const ships = await prisma.shipment.count({ where: { factoryId: id } });
    if (left || ships) {
      await prisma.factories.update({ where: { id }, data: { status: "BLOCKED" } }).catch(() => {});
      continue;
    }
    await prisma.workers.deleteMany({ where: { factory_id: id } });
    await prisma.factoryPayouts.deleteMany({ where: { factory_id: id } });
    await prisma.factories.delete({ where: { id } });
    removed++;
  }
  console.log(`o'chirildi: ${free.length} mahsulot, ${removed} brend` + (ordered.length ? `; buyurtmasi borlari yashirildi: ${ordered.length}` : ""));
}

async function idsByName(trModel, fk, names) {
  const rows = await prisma[trModel].findMany({ where: { lang: "uz", name: { in: names } }, select: { [fk]: true } });
  return [...new Set(rows.map((r) => r[fk]))];
}

async function seed() {
  const already = await prisma.factories.count({ where: { login: { startsWith: LOGIN } } });
  if (already) {
    console.log(`allaqachon bor: ${already} ta TEST brend (avval --clean)`);
    return;
  }
  const day = 86400000;
  let n = 0;
  for (const [bi, b] of BRANDS.entries()) {
    const created = new Date(Date.now() - b.since * day);
    const f = await prisma.factories.create({
      data: {
        name: b.name,
        description: b.desc[0],
        phone: `+99890000${String(bi + 1).padStart(4, "0")}`,
        address: "Toşkent (sinov brendi)",
        bts_region_code: "0",
        bts_city_code: "0",
        bts_branch_code: "0",
        login: `${LOGIN}${String(bi + 1).padStart(2, "0")}`,
        password: await bcrypt.hash(crypto.randomBytes(24).toString("hex"), 10),
        status: "ACTIVE",
        createdAt: created,
      },
    });
    for (const [k, it] of b.items.entries()) {
      const [im, cat, price, sizes, colors, uz, ru, en] = it;
      const sizeIds = await idsByName("sizeTranslations", "sizeId", sizes);
      const colorIds = await idsByName("colorTranslations", "colorId", colors);
      await prisma.products.create({
        data: {
          price,
          product_images: [img(I[im])],
          type: "FACTORY",
          actual_product_link: MARK,
          factory_id: f.id,
          status: "PUBLISHED",
          weight: 0.6,
          volume_x: 30,
          volume_y: 25,
          volume_z: 6,
          createdAt: new Date(created.getTime() + (k + 1) * 3 * day),
          categories: { connect: [{ id: cat }] },
          sizes: { connect: sizeIds.map((id) => ({ id })) },
          colors: { connect: colorIds.map((id) => ({ id })) },
          translations: {
            create: [
              { lang: "uz", name: uz, description: `${b.name} — ${b.desc[0]}` },
              { lang: "ru", name: ru, description: `${b.name} — ${b.desc[1]}` },
              { lang: "en", name: en, description: `${b.name} — ${b.desc[2]}` },
            ],
          },
        },
      });
      n++;
    }
  }
  console.log(`qo'shildi: ${BRANDS.length} brend, ${n} mahsulot`);
}

try {
  if (process.argv.includes("--clean")) await clean();
  else await seed();
} catch (e) {
  console.error("XATO:", e?.message || e);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
