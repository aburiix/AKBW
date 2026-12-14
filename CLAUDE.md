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
- **Admin xodimlari** (2026-12-11): Ega (`is_owner`) > Direktor > Menejer > Ishchi (`Admins.level`). Menejer/Ishchi faqat berilgan bölimlar: `permissions` = `orders.view` / `orders.edit`.
  Tekshiruv bitta joyda — `checkAdmins` → `server/src/utils/staffAccess.ts` (`resolveTarget`: router yöli → bölim; xaritada yöq yöl Menejer/Ishchi uçun yopiq). **Yangi admin router qöşsangiz — shu xaritaga ham qöşing.**
  Login avtomatik (`aziz.karimov`), kiriş: login yoki telefon. Admin → «Xodimlar» (`/staff`): Direktor/ega — hamma; Menejer (`staff.edit`) — faqat öz qöşgan Ishçilari (`createdById`), huquqi Menejernikidan oşmaydi (`grantCaps`/`clipToCaps`; amalda ham `effectivePermissions` bilan çeklanadi). Direktorni faqat ega tayinlaydi. Panelda nusxa: `admin/src/shared/lib/access.ts`.
- **Brendlar (sayt, 2026-12-08, deploy qilingan)**: bosh sahifada brendlar qatori, `/brands` (qidiruv, saralash), `/brands/<id>-<slug>` (brend haqida + mahsulotlari, kategoriya, saralash, «Köproq»), mahsulot kartasida brend nomi, mahsulot sahifasida brend bloki. Brend = faol (ACTIVE) hamkor (Factories), kamida 1 ta sotuvdagi mahsulot bilan. API: `GET /api/brands`, `GET /api/brands/:slug`, `GET /api/product?brand_id=`. Maket: `dizayn-maket/brendlar.html`. Ilovada ham bor (2026-12-08): bosh sahifa qatori, `brands.tsx`, `brand/[slug].tsx`, mahsulotda brend bloki — EAS build kerak. Saytda `[locale]/loading.tsx` olib tashlandi: u bilan har qanday yo'q manzil 404 emas, 200 qaytarardi.
  **TEST ma'lumot jonli bazada** (2026-12-08): 10 brend (login `test_brand_01..10`, paroli tasodifiy — kabinetga kirilmaydi) + 50 mahsulot (`actual_product_link = TEST_BRAND_SEED`, rasmlar images.unsplash.com). Ishga tushirishdan oldin o'chirish: `cd /opt/akbw/deploy && docker compose cp seed/test-brands.mjs server:/app/test-brands.mjs && docker compose exec -T server node /app/test-brands.mjs --clean`. Skript: `deploy/seed/test-brands.mjs`.

## Kim uchun: jins va yosh (2026-12-10, ✅ deploy qilingan 2026-12-11)
- Maqsad (foydalanuvchi): AKBW — hamma uchun, chaqaloqdan keksagacha, har qanday jins, arzondan premiumgacha. Reja 4 bosqich: 1) mahsulotda jins/yosh ✅ kod; 2) narx toifasi avtomatik ✅ kod; 3) saytda/ilovada filtrlar ✅ kod; 4) mijozga moslashish (bosh sahifa, «Oilam», byudjet) ✅ kod. Keyin (faqat so'ralganda): VIP a'zolik.
- Baza: `Products.gender` (FEMALE/MALE/UNISEX, null — belgilanmagan), `Products.age_groups` (BABY 0–2, TODDLER 2–7, KID 7–12, TEEN 12–17, ADULT 18+). Migratsiya `20261210180000_product_audience` mavjud mahsulotlarni kategoriyadan to'ldiradi (Ayollar→FEMALE/ADULT, Qizlar→FEMALE/TODDLER+KID, Çaqaloqlar→UNISEX/BABY; Poyabzal/Aksessuar — bo'sh). PGlite'da sinalgan.
- Qoida: `server/src/utils/audience.util.ts` (testlar `test/audience.test.ts`), kabinetda nusxasi `factory/src/shared/lib/audience.ts`. `services/audience.service.ts` → `resolveAudience`: yuborilmasa kategoriyadan taxmin (admin yaratish/tahrir, import).
- API: kabinet `POST /factory/products` da `gender` + `age_groups` majburiy; admin ixtiyoriy. Ommaviy `GET /api/product?gender=FEMALE` (uniseks ham chiqadi) `&age_group=KID,TEEN`; javobda `gender`, `age_groups`.
- UI: kabinet formasida «Kim uçun» (kategoriyadan taxmin, sotuvchi o'zgartiradi), o'lchamlar guruhlab (harfli / raqamli / bolalar bo'yi); admin mahsulot oynasida «Kim uchun».
- Bolalar o'lchamlari: `deploy/seed/kids-sizes.mjs` (50–170 sm, 6 sm qadam + poyabzal 16–24; takror ishlatsa xavfsiz, `--dry`). Deploydan keyin bir marta.
- «Bolalar» bo'limi (2026-12-13, foydalanuvchi qarori): Çaqaloqlar/Qizlar/Öğil bolalar o'rniga **kiyim turi** böyiça 12 ta kategoriya (Bodi va kombinezonlar, Futbolka va toplar, Köylaklar, … Ichki kiyim); qiz/öğil va yoş — filtr (gender/age_groups). Migratsiya `20261213190000_kids_categories_by_type` (eski mahsulotlar nomiga qarab ötkaziladi, eski kategoriyalar öçiriladi). Taxmin: «Bolalar → X» → UNISEX, 2–12 yoş; «Bodi va kombinezonlar» → çaqaloq.
- Deploy: server (migratsiya) + factory + admin, keyin kids-sizes.mjs.

## Narx toifasi: Arzon / O'rta / Premium (2026-12-10, ✅ deploy qilingan 2026-12-11)
- Foydalanuvchi qarori: toifa **narxdan avtomatik** (admin/brend qo'lda qo'ymaydi). Narx — chegirmasiz (aksiyadagi premium premiumligicha qoladi).
- Chegaralar kategoriyada: `Categories.tier_mid_from`, `tier_premium_from` (so'm). narx < mid — BUDGET, < premium — MID, qolgani — PREMIUM. Bo'sh — ota bo'limdan, u ham bo'sh — standart 200 000 / 800 000. Bir nechta kategoriya — id bo'yicha birinchisi (chegarasi borlardan).
- Saqlanadi: `Products.price_tier` (filtr uchun). Qayta hisob: `services/priceTier.service.ts` — yaratishda `computeTier`, narx/kategoriya o'zgarsa `refreshTier`, chegara yoki kategoriya ota bo'limi o'zgarsa/o'chirilsa — hammasi `recomputePriceTiers()`. Qoida: `utils/priceTier.util.ts` (testlar `test/priceTier.test.ts`); kabinetda nusxasi `factory/src/shared/lib/priceTier.ts`.
- Migratsiya `20261210200000_price_tier`: boshlang'ich chegaralar uz nomlar bo'yicha (bo'limlar + futbolka, ichki kiyim, ustki kiyim, kostyum, krossovka, sumka va h.k.) va mavjud mahsulotlar toifasi. PGlite'da sinalgan.
- API: `GET /api/product/price-tiers` (ochiq; adminga sotuvdagi mahsulot soni toifalar bo'yicha), `PUT /api/product/price-tiers` (admin, {categories:[{id, tier_mid_from, tier_premium_from}]}, O'rta < Premium tekshiriladi, keyin hamma mahsulot qayta hisoblanadi). Filtr: `GET /api/product?price_tier=BUDGET,MID`; javobda `price_tier`.
- UI: admin → Kategoriyalar → «Narx toifalari» (`/price-tiers`, bo'sh maydon = meros, noto'g'ri bo'lsa saqlamaydi); kabinet mahsulot formasida narx ostida «Toifa: …» va shu kategoriya chegaralari.
- Deploy: server (migratsiya) + factory + admin.

## Sayt va ilovada «Kim uchun» / toifa filtrlari (2026-12-11, ✅ deploy qilingan 2026-12-11)
- Maket: `dizayn-maket/kim-uchun.html` (foydalanuvchi tasdiqlagan). Mijozga «Arzon» emas — **«Hamyonbop»** (admin/kabinetda «Arzon»). Kartada faqat Premium belgisi.
- Qoida: `client/src/shared/lib/audience.ts` (ilovada nusxasi + yorliqlar `akbw-mobile/src/lib/audience.ts`). Sayt URL: `/filters?who=women|men|kids|baby&age=toddler|kid|teen&sex=girl|boy&tier=budget|mid|premium` → server `gender` / `age_group` / `price_tier` (ayollar/erkaklar = ADULT; bolalar = TODDLER,KID,TEEN; o'smirlar = who=kids&age=teen).
- Sayt: katalog qayta yozildi — «Kim uchun» qatori (kompyuterda yon panelda), Bolalar ichida yosh + qiz/o'g'il, toifa almashtirgich, tanlangan filtrlar ✕ bilan, o'lchamlar guruhlab (bolalarga bo'y + taxminiy yosh), «Yana ko'rsatish» (24 tadan). Eski xato tuzatildi: rang/o'lcham/narx/saralash serverga yuborilmas edi, narx max 150 000 bilan cheklangan edi. Bosh sahifa: «Kim uçun?» doiralari + «Byudjetingiz böyiça» kartalari (`widgets/welcome/AudienceBlocks.tsx`). Mahsulot sahifasi: «Kim uçun / Yoşi / ✦ Premium toifa», bo'y o'lchami tagida yosh. Tarjimalar `Audience` (uz/ru/en).
- Ilova: katalogda kategoriya chiplari o'rniga «Kim uchun» + toifa (kategoriya filtr oynasiga ko'chdi), filtr oynasi tugmasida natija soni («N ta mahsulotni ko'rsatish»), bosh sahifada doiralar + byudjet (katalogga `who/age/tier/k` bilan), kartada Premium, mahsulotda yorliqlar. Ilova o'zgarishi — EAS build bilan chiqadi (launch vazifasi).
- Sinov: mock API bilan (sayt :3015, ilova veb :8091) ko'rildi; haqiqiy bazada emas. Diqqat: Poyabzal/Aksessuarlarda `gender` bo'sh → «Ayollar»/«Erkaklar» filtrida chiqmaydi (kabinetda yangi mahsulotda majburiy).
- Deploy: server (2 migratsiya, oldingi bo'limlar) + client + factory + admin.

## «Oilam», byudjet va moslashgan bosh sahifa (2026-12-11, 4-bosqich, ✅ deploy qilingan 2026-12-11)
- Maket: `dizayn-maket/oilam.html` (tasdiqlangan).
- Server: migratsiya `20261211120000_family` — `FamilyMember` (is_self «Men», ism, relation SPOUSE/CHILD/PARENT/OTHER, gender FEMALE/MALE, tug'ilgan oy/yil, bo'y, ko'krak/bel/son, kiyim harfi, poyabzal, `measured_by`/`measured_at` — VIP menejer uchun, mijoz o'zgartira olmaydi) + `User.budget_tiers PriceTier[]`. API: `GET/POST /api/user/me/family`, `PUT/DELETE /api/user/me/family/:id` (10 ta a'zo chegarasi; POST is_self — mavjud «Men»ni yangilaydi), `PUT /api/user/me` `budget_tiers`. Akkaunt o'chirilsa a'zolar ham o'chadi. Qoida: `server/src/utils/family.util.ts` (yosh, guruh, bo'y → o'lcham, a'zo → filtr, mahsulot mosmi) + `test/family.test.ts`; sayt `client/src/shared/lib/family.ts` va ilova `akbw-mobile/src/lib/family.ts` — nusxalar.
- «Men»: jins va tug'ilgan sana profildan (User.gender/birthDate), o'lchamlar FamilyMember(is_self)da.
- Sayt: profilda «Oilam» + «Qaysi narxlar sizga qulay?» (`features/family/ui`), bosh sahifada «Xayrli kun / Siz uchun» va «Oilangiz uchun · Kimga qaraymiz?» (`widgets/welcome/PersonalBlocks.tsx`; byudjetda topilmasa — byudjetsiz), mehmonga «Oilangizni qo'shing» kartasi; katalogda a'zo chiplari (`?m=self|id` → kim uchun + yosh + jins + o'lchamlar); mahsulotda «Aliga mos o'lcham — 128» va «Savatga qo'shish — Ali uchun»; savatda «Ali uchun» (faqat savatda, buyurtmaga yozilmaydi). Tarjimalar `Family` (uz/ru/en).
- Ilova: xuddi shular — `components/FamilySection.tsx`, `app/family-member.tsx` (qo'shish/tahrir ekrani), `components/PersonalBlocks.tsx`, katalog chiplari, mahsulot, savat; ma'lumot `lib/familyStore.ts`.
- Sinov: server testlari 76/76, migratsiya PGlite'da; sayt va ilova (veb) mock API bilan ko'rildi.
- Deploy: server (3 migratsiya: audience, price_tier, family) + client + factory + admin.

## Ochiq ishlar
0. **Disk tozalandi (2026-12-11):** build kesh + dangling image'lar o'chirildi → 19% band, 62 GB bo'sh. Har bir necha deploydan keyin: `docker builder prune -af && docker image prune -f` (volume'larga tegilmaydi).
1. App Store: foydalanuvchi Apple Developer'ga yozilmoqda ($99). Keyin: `eas.json`, skrinshotlar, do'kon matnlari (uz/ru/en), privacy labels, `apple-app-site-association` → EAS build → TestFlight → review.
   Review'dan OLDIN: to'lov (kamida bittasi), BTS, 10–20 ta haqiqiy mahsulot.
2. BTS login, Payme/Click/Paynet, AI kaliti (yuqoridagi jadval).
3. №1 test buyurtma bo'sh (mahsuloti o'chgan) — o'chirish mumkin.
4. Branch `mobil-ilova` → `main` merge (foydalanuvchi qiladi).

## Umumiy chat: AI + operator (2026-12-12, ✅ deploy qilingan 2026-12-12)
- «Yordam» (HelpChat), «Mahsulot sörovi» (AskForChat) va «AI suhbatlar» → bitta chat. Model: `AssistantThread` (+ `status` AI|WAITING|OPERATOR|CLOSED, `ai_enabled`, `operator_id`, `product_id`, `source`), `AssistantMessage.role` + `operator`/`system`. Migratsiya `20261212100000_unified_chat`. Maket: `dizayn-maket/umumiy-chat.html`.
- Avval AI; mijoz «Operator» bossa, AI `request_operator` chaqirsa, AI kaliti yöq/limit/xato bölsa → WAITING. Operator yozsa AI öçadi. AI kaliti hozir yöq → hamma xabar operatorga.
- API: `GET /api/assistant/current`, `POST /api/assistant/operator`, `GET /threads/:id?after=`; admin: `GET /admin/threads?status=&q=`, `GET /admin/chat-counts`, `POST /admin/threads/:id/messages`, `PATCH /admin/threads/:id`. Ruxsat: `support` (AI limit — `ai_chats`).
- Admin: `/chats` (eski `/support`, `/ai-chats`, `/product-support` → yönaltiriladi). Sayt: chat oynasi + mahsulotda «Savol berish». Ilova: «AI» tab → «Chat» (EAS build kerak). Eski `/chat/*` endpointlar hali turibdi (ilovaning eski versiyasi uçun).
- **Bosh sahifa tanishtiruv paneli** (2026-12-12): birinçi panel — «AKBW haqida» (marketpleys nima, 3 band, bitta tugma «Mahsulotlarga ötiş» → katalog). Logo juftlik ortida töliq; foni panelga eriydi (sayt: `.hero-logo-fade` mask `globals.css`; ilova: `assets/img/hero-glass-logo-fade.png` — tepa/pasti şaffof). Maket: `dizayn-maket/tanishtiruv.html`. Ilovada — EAS build kerak.
  Matnlar admin'dan tahrirlanadi: Admin → Tizim → «AKBW haqida» (`/about-akbw`, bölim ruxsati `content`). Saqlanadi `AppSetting.home_intro` (uz/ru/en: kicker, title, text, 3 band); API: ommaviy `GET /api/site-content/home-intro`, admin `GET|PUT /api/site-content/admin/home-intro`. Bo'sh maydon — standart tarjima. Juftlik rasmi ham almashtiriladi: `POST /api/site-content/admin/home-intro/image` — faqat fonsiz PNG (çetlarning ≥60% şaffof, 300–4096px, ≤8 MB); `server/src/utils/pngAlpha.ts` şaffof çetni qirqib, standart rasm kadriga (2:3, odamlar 85,2%, pastda 5,4%) joylaydi → `uploads/home-intro-*.png`, `home_intro.image`.
- **Rang tizimi (2026-12-14, faqat mobil ilova)**: brend topşirig'i — iliq jigarrang/krem, sof #000/#fff yöq; tungi fon radial #4a2d19→#0b0806, matn #f8ecdc, urğu #c9ad96; kunduzgi fon #fbf4ec→#e3d0bb, matn #2b1a0f, ikkinçi #4a3020, urğu #8c6a4f. Kod: `akbw-mobile/src/lib/theme.ts` (DARK/LIGHT, `glow` = ekran foni). Sayt, admin, kabinet — hali eski palitra (foydalanuvchi faqat ilovani tanladi).
