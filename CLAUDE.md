# AKBW — Aburiix Kraft Brand Wear (akbw.uz)

**Kiyim marketpleysi**: turli brendlar/sotuvchilar o'z kiyimini sotadi (AKBW o'zi brend emas). Kodda sotuvchi = `Factories` modeli, kabineti `akbw-main/factory`. Narx so'mda, yetkazish BTS orqali. 1688/Taobao importi — qo'shimcha manba.
Muloqot o'zbek tilida (lotin). Bu fayl — loyihaning joriy holati (2026-12-01), har bir yangi sessiya uni o'qiydi.
Joylashuv: `~/Documents/CLOUDE/AKBW PROJECTS/code` (eski `~/Desktop/work pro/AKBW` — yorliq). Media, aktual rasmlar, suhbatlar — bir papka yuqorida.

## Qoidalar (foydalanuvchi talabi)
- **O'zbekcha matn — YANGI alifboda**: O'→**Ö**, G'→**Ğ**, Sh→**Ş**, Ch→**Ç** (sayt uz.json, ilova `toNewLatin()`, kategoriya/rang nomlari bazada ham shunday).
- Sayt mobil versiyasi = ilova 1:1 (dizayn, rang, shrift); desktop sayt alohida.
- Dizayn o'zgarishlarida avval maket (`dizayn-maket/`), keyin kod.
- **Maxfiy ma'lumot (parol, kalit, token) Claude kiritmaydi va ko'rsatmaydi** — foydalanuvchi `deploy/set-*.sh` skriptlari bilan yashirin kiritadi. Chatga tashlangan kalit takrorlanmaydi.
- Git: branch `mobil-ilova`. Commit/push/deploy — faqat foydalanuvchi so'raganda ("Ha, chiqar").

## Tuzilma
| Papka | Nima |
|---|---|
| `akbw-main/server` | Express + Prisma + Postgres (api.akbw.uz) |
| `akbw-main/client` | Next.js 15 sayt (akbw.uz), next-intl uz/ru/en |
| `akbw-main/admin` | Admin panel (admin.akbw.uz) — production SHU papkadan quriladi |
| `akbw-main/ext` | Chrome kengaytmasi «AKBW Importer» (build → `ext/dist`, Chrome'da Load unpacked) |
| `akbw-mobile` | Expo SDK 58 ilova (iOS/Android), `uz.akbw.app` |
| `akbw-design/shop-bot` | Telegram do'kon boti (mini app → sayt) |
| `deploy/` | docker-compose, nginx, `set-*.sh` skriptlar |

## Server va deploy
- VPS `45.138.159.81`. Kalitlar: `~/.ssh/akbw_ci` → `deploy@` (deploy), `~/.ssh/akbw_vps` → `root@` (root skriptlarni foydalanuvchi o'zi ishga tushiradi).
- Kod: `/opt/akbw/`, sozlamalar: `/opt/akbw-env/*.env` (server.env, shop-bot.env, bot.env).
- Deploy: `rsync -az --exclude node_modules --exclude dist --exclude .next --exclude '.env*'` → `/opt/akbw/akbw-main/<qism>/`,
  keyin serverda **fonda**: `cd /opt/akbw/deploy && nohup sh -c "docker compose build server client admin && docker compose up -d …" > /tmp/akbw-build.log 2>&1 &`
  (admin build 10+ daqiqa — SSH uzilsa ham ishlashi uchun nohup). Server konteyneri ishga tushganda `prisma migrate deploy`.
- Baza: `docker exec akbw-db psql -U postgres -d akbw` (heredoc stdin bilan; `docker exec -i` heredoc'ni yutadi — `</dev/null` yoki stdin'dan SQL).
- Server 1688/Taobao'ga ULANA OLMAYDI (DNS/provayder). Shu sabab 1688 importi faqat kengaytma orqali.

## Sozlamalar holati (serverda)
| Nima | Holat |
|---|---|
| Admin login | ✅ telefon +998905661107, parol `set-admin.sh` bilan (2026-11-29 yangilangan) |
| Telegram kanal | ✅ @akbwuz, do'kon boti admin, `set-channel.sh` |
| BTS | ❌ test API (apitest.bts.uz) login/parolni RAD ETYAPTI — BTS'dan to'g'ri ma'lumot kerak, `set-bts.sh` |
| Payme / Click / Paynet | ❌ kalitlar yo'q — to'lov ishlamaydi ("… tölovi hali ulanmagan") |
| Anthropic (AI) | ❌ kalit yo'q — foydalanuvchi console.anthropic.com'da olmoqda; `bash /opt/akbw/deploy/set-anthropic.sh` (root) |
| SMS (Eskiz) | sinov akkaunti TEST_LOGIN_PHONES/CODE bilan (Apple review uchun ham) |

## Tayyor funksiyalar (2026-11-27 … 12-01)
- **Import**: kengaytma (1688 sahifasini `window.context` dan o'qiydi: nom, ¥ narx, galereya, variantlar, vazn) + admin «Link orqali qo'shish» (oddiy saytlar) + ommaviy import.
  Narx serverda: `(asl × kurs + vazn × kargo) × (1 + ustama)`, yaxlitlash — admin → Mahsulotlar → «Import» sozlamalari.
  Mahsulot **DRAFT («Kutishda»)** — saytda/ilovada/AI/buyurtmada ko'rinmaydi; admin «Tasdiqlash» (+ Telegram kanal).
  O'lchamlar sahifadan; ranglar AI rasmdan (kalit bo'lsa) yoki variant nomlaridan; kategoriya AI rasmdan yoki qo'lda.
- **Telegram kanal**: tasdiqlashda post (rasm, narx, o'lcham, rang, «Sotib olish»); tahrirlansa post yangilanadi; o'chirilsa o'chadi.
- **Admin**: Hammasi/Sotuvda/Kutishda, belgilab bittada o'chirish (buyurtmasi borlar qoldiriladi), Import sozlamalari.
- **Xatoliklar** sayt va ilovada jim qolmaydi (toast, server sababi bilan).
- **Katalog** (2026-11-30): 5 bo'lim / 36 kategoriya, 39 o'lcham, 22 rang — uz (yangi alifbo) / ru / en.
- Server logiga parol/token yozilmaydi (`safeErr`).
- **Brendlar (sayt, 2026-12-08, deploy qilingan)**: bosh sahifada brendlar qatori, `/brands` (qidiruv, saralash), `/brands/<id>-<slug>` (brend haqida + mahsulotlari, kategoriya, saralash, «Köproq»), mahsulot kartasida brend nomi, mahsulot sahifasida brend bloki. Brend = faol (ACTIVE) hamkor (Factories), kamida 1 ta sotuvdagi mahsulot bilan. API: `GET /api/brands`, `GET /api/brands/:slug`, `GET /api/product?brand_id=`. Maket: `dizayn-maket/brendlar.html`. Ilovada ham bor (2026-12-08): bosh sahifa qatori, `brands.tsx`, `brand/[slug].tsx`, mahsulotda brend bloki — EAS build kerak. Saytda `[locale]/loading.tsx` olib tashlandi: u bilan har qanday yo'q manzil 404 emas, 200 qaytarardi.
  **TEST ma'lumot jonli bazada** (2026-12-08): 10 brend (login `test_brand_01..10`, paroli tasodifiy — kabinetga kirilmaydi) + 50 mahsulot (`actual_product_link = TEST_BRAND_SEED`, rasmlar images.unsplash.com). Ishga tushirishdan oldin o'chirish: `cd /opt/akbw/deploy && docker compose cp seed/test-brands.mjs server:/app/test-brands.mjs && docker compose exec -T server node /app/test-brands.mjs --clean`. Skript: `deploy/seed/test-brands.mjs`.

## Ochiq ishlar
1. App Store: foydalanuvchi Apple Developer'ga yozilmoqda ($99). Keyin: `eas.json`, skrinshotlar, do'kon matnlari (uz/ru/en), privacy labels, `apple-app-site-association` → EAS build → TestFlight → review.
   Review'dan OLDIN: to'lov (kamida bittasi), BTS, 10–20 ta haqiqiy mahsulot.
2. BTS login, Payme/Click/Paynet, AI kaliti (yuqoridagi jadval).
3. №1 test buyurtma bo'sh (mahsuloti o'chgan) — o'chirish mumkin.
4. Branch `mobil-ilova` → `main` merge (foydalanuvchi qiladi).
