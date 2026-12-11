// Bolalar o'lchamlari: bo'y bo'yicha (50–170 sm, 6 sm qadam — MDH/Yevropa standarti) va bolalar poyabzali (16–24).
// Takror ishga tushirsa ham xavfsiz: bor o'lcham qayta qo'shilmaydi. --dry — faqat nima qo'shilishini ko'rsatadi.
// Server konteyneri ichida:
//   docker compose cp seed/kids-sizes.mjs server:/app/kids-sizes.mjs
//   docker compose exec -T server node /app/kids-sizes.mjs [--dry]
import { prisma } from "/app/dist/db/client.js";

const DRY = process.argv.includes("--dry");

const HEIGHTS = [];
for (let h = 50; h <= 170; h += 6) HEIGHTS.push(h);
const KIDS_SHOES = [16, 17, 18, 19, 20, 21, 22, 23, 24];

const sizes = [
  ...HEIGHTS.map((h) => ({ uz: `${h} sm`, ru: `${h} см`, en: `${h} cm` })),
  ...KIDS_SHOES.map((n) => ({ uz: String(n), ru: String(n), en: String(n) })),
];

const existing = new Set(
  (await prisma.sizeTranslations.findMany({ where: { lang: "uz" }, select: { name: true } })).map((t) =>
    t.name.trim().toLowerCase(),
  ),
);

let added = 0;
for (const s of sizes) {
  if (existing.has(s.uz.toLowerCase())) continue;
  added++;
  if (DRY) {
    console.log("+", s.uz);
    continue;
  }
  await prisma.sizes.create({
    data: {
      translations: {
        create: [
          { lang: "uz", name: s.uz },
          { lang: "ru", name: s.ru },
          { lang: "en", name: s.en },
        ],
      },
    },
  });
}
console.log(`${DRY ? "Qo'shiladi" : "Qo'shildi"}: ${added} ta o'lcham (jami ro'yxatda ${sizes.length}).`);
await prisma.$disconnect();
