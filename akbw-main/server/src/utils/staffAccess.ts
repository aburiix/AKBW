/**
 * Admin panel xodimlari: darajalar va bölim ruxsatlari.
 *
 * - Ega (is_owner) — hamma narsa.
 * - Direktor — hamma bölimlar + «Xodimlar» (Menejer/Ishchi qöşadi, öçiradi, ruxsat beradi).
 * - Menejer / Ishchi — faqat Direktor bergan bölimlar: "orders.view" (köriş) yoki "orders.edit" (özgartiriş).
 * - Menejerga "staff.edit" berilsa — öz Ishçilarini qöşadi/öçiradi va ularga faqat özida bor huquqlarni beradi.
 *   Ishçining amaldagi huquqi har doim uni qöşgan Menejer huquqi bilan çeklanadi (Menejerdan olinsa — Ishçidan ham ketadi).
 *
 * Tekshiruv bitta joyda: checkAdmins har bir admin so'rovini shu yerdagi xarita orqali bölimga bog'laydi.
 * Xaritada yöq yöl Menejer/Ishchi uçun yopiq (xavfsiz tomonga).
 */

export const SECTIONS = [
  { key: "dashboard", label: "Dashboard" },
  { key: "statistics", label: "Statistika" },
  { key: "orders", label: "Buyurtmalar" },
  { key: "payments", label: "Tölovlar" },
  { key: "shipments", label: "Yuklar (jönatiş)" },
  { key: "coupons", label: "Kuponlar" },
  { key: "products", label: "Mahsulotlar, kategoriyalar, fasllar, import" },
  { key: "factories", label: "Sotuvçilar (brendlar)" },
  { key: "payouts", label: "Brendlarga tölov" },
  { key: "workers", label: "Ishchilar (brend ishchilari)" },
  { key: "users", label: "Mijozlar" },
  { key: "support", label: "Chatlar (mijozlarga javob)" },
  { key: "ai_chats", label: "AI sozlamalari (kunlik limit)" },
  { key: "notifications", label: "Bildirishnomalar" },
  { key: "content", label: "Sayt matnlari («AKBW haqida»)" },
  { key: "staff", label: "Öz Ishçilarini qöşiş va boshqariş" }, // faqat Menejer uçun
] as const;

export type SectionKey = (typeof SECTIONS)[number]["key"];
export type Action = "view" | "edit";
export type Level = "DIRECTOR" | "MANAGER" | "WORKER";

const SECTION_KEYS = new Set<string>(SECTIONS.map((s) => s.key));

/** Darajani tanlaganda avtomatik belgilanadigan ruxsatlar (Direktor keyin özgartira oladi) */
export const LEVEL_PRESETS: Record<Exclude<Level, "DIRECTOR">, string[]> = {
  MANAGER: [
    "dashboard.view",
    "statistics.view",
    "orders.edit",
    "payments.view",
    "shipments.edit",
    "coupons.edit",
    "products.edit",
    "factories.edit",
    "workers.view",
    "users.edit",
    "support.edit",
    "ai_chats.view",
    "notifications.edit",
    "staff.edit",
  ],
  WORKER: ["dashboard.view", "orders.edit", "shipments.edit", "products.view", "users.view", "support.edit"],
};

/** Faqat tanish ruxsatlar qoladi, takrorlar olib tashlanadi; "staff" — faqat Menejerga */
export function cleanPermissions(list: unknown, level: string = "MANAGER"): string[] {
  if (!Array.isArray(list)) return [];
  const out = new Map<string, Action>();
  for (const p of list) {
    if (typeof p !== "string") continue;
    const [sec, act] = p.split(".");
    if (!sec || !SECTION_KEYS.has(sec) || (act !== "view" && act !== "edit")) continue;
    if (sec === "staff" && level !== "MANAGER") continue;
    if (out.get(sec) !== "edit") out.set(sec, act);
  }
  return [...out].map(([sec, act]) => `${sec}.${act}`);
}

/** Bölim → eng yuqori huquq ("edit" köriş huquqini ham öz ichiga oladi) */
export type Caps = Map<string, Action>;

const capsFrom = (perms: string[] | null | undefined): Caps => {
  const m: Caps = new Map();
  for (const p of perms ?? []) {
    const [sec, act] = p.split(".");
    if (!sec || (act !== "view" && act !== "edit")) continue;
    if (m.get(sec) !== "edit") m.set(sec, act);
  }
  return m;
};

/** Ruxsatlarni çegaraga moslaydi: edit → (çegara view bölsa) view; çegarada yöq — olib tashlanadi */
export function clipToCaps(perms: string[], caps: Caps): string[] {
  const out: string[] = [];
  for (const p of perms) {
    const [sec, act] = p.split(".");
    const cap = sec ? caps.get(sec) : undefined;
    if (!cap || !sec) continue;
    out.push(act === "edit" && cap === "edit" ? `${sec}.edit` : `${sec}.view`);
  }
  return cleanPermissions(out);
}

type Target = { section: SectionKey; action: Action } | "any" | "staff" | "owner" | null;

/** So'rov qaysi bölimga tegişli: baseUrl — router ulangan yöl (/api/order), path — router ichidagi yöl */
export function resolveTarget(baseUrl: string, path: string, method: string): Target {
  const action: Action = method === "GET" || method === "HEAD" ? "view" : "edit";
  const sec = (section: SectionKey, a: Action = action) => ({ section, action: a });

  switch (baseUrl) {
    case "/api/admin":
      return path === "/me" ? "any" : "staff";
    case "/api/owner":
      return "owner"; // har bir handler is_owner'ni özi tekshiradi
    case "/api/dashboard":
      return path.startsWith("/statistics") ? sec("statistics") : sec("dashboard");
    case "/api/order":
      return sec("orders");
    case "/api/transactions":
      return sec("payments");
    case "/api/shipment":
    case "/api/delivery":
      return sec("shipments");
    case "/api/coupon":
      return sec("coupons");
    case "/api/product":
    case "/api/style":
    case "/api/import":
      return sec("products");
    case "/api/factory":
      if (/^\/(payouts\b|\d+\/payouts\b)/.test(path)) return sec("payouts");
      return sec("factories");
    case "/api/factory/workers":
      return sec("workers");
    case "/api/user":
      return sec("users");
    case "/api/chat":
      return sec("support");
    case "/api/assistant":
      // AI sozlamalari (limit) — ai_chats; Chatlar (operator javobi) — support
      if (path.startsWith("/admin/settings")) return sec("ai_chats");
      return sec("support");
    case "/api/site-content":
      return sec("content");
    case "/api/notification":
      return sec("notifications");
    default:
      return null;
  }
}

type StaffBase = { is_owner?: boolean; level?: string | null; permissions?: string[] | null };
type StaffLike = StaffBase & { createdBy?: StaffBase | null };

export const isDirector = (a: StaffBase) => Boolean(a.is_owner) || a.level === "DIRECTOR";

/** Amaldagi huquqlar: öz ruxsatlari, qöşgan Menejer huquqi bilan çeklangan */
export function effectivePermissions(a: StaffLike): string[] {
  const own = cleanPermissions(a.permissions ?? [], a.level ?? "WORKER");
  if (!a.createdBy || isDirector(a.createdBy)) return own;
  return clipToCaps(own, capsFrom(a.createdBy.permissions));
}

/** Bu xodim boşqalarga qaysi huquqlarni bera oladi (Direktor — hammasi) */
export function grantCaps(a: StaffLike): Caps {
  if (isDirector(a)) return new Map(SECTIONS.map((s) => [s.key, "edit" as Action]));
  const caps = capsFrom(effectivePermissions(a));
  caps.delete("staff"); // Ishçi xodim qöşa olmaydi
  return caps;
}

export function hasPermission(a: StaffLike, section: SectionKey, action: Action): boolean {
  if (isDirector(a)) return true;
  const cap = capsFrom(effectivePermissions(a)).get(section);
  return cap === "edit" || (action === "view" && cap === "view");
}

/** Xodimlar bölimini ochadimi: Direktor yoki "staff.edit" berilgan Menejer */
export const canManageStaff = (a: StaffLike) =>
  isDirector(a) || (a.level === "MANAGER" && hasPermission(a, "staff", "edit"));

/** null — ruxsat bor; aks holda rad etiş sababi */
export function checkStaffAccess(a: StaffLike, baseUrl: string, path: string, method: string): string | null {
  if (a.is_owner) return null;
  const t = resolveTarget(baseUrl, path, method);
  if (t === "any" || t === "owner") return null;
  if (t === "staff") return canManageStaff(a) ? null : "Xodimlarni boshqariş uçun ruxsatingiz yöq";
  if (t === null) return isDirector(a) ? null : "Bu bölimga ruxsatingiz yöq";
  return hasPermission(a, t.section, t.action)
    ? null
    : t.action === "view"
      ? "Bu bölimni köriş uçun ruxsatingiz yöq"
      : "Bu bölimda özgartiriş uçun ruxsatingiz yöq";
}

/** "Aziz Karimov" → "aziz.karimov" (lotin, kichik harf); bo'sh bo'lsa "xodim" */
const CYR: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", ғ: "g", д: "d", е: "e", ё: "yo", ж: "j", з: "z", и: "i", й: "y", к: "k", қ: "q",
  л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ў: "o", ф: "f", х: "x", ҳ: "h", ц: "s",
  ч: "ch", ш: "sh", щ: "sh", ъ: "", ы: "i", ь: "", э: "e", ю: "yu", я: "ya",
};
export function loginBase(name: string, lastName: string): string {
  const slug = (s: string) =>
    s
      .toLowerCase()
      .replace(/[а-яёғқўҳ]/g, (c) => CYR[c] ?? "")
      .replace(/ö/g, "o")
      .replace(/ğ/g, "g")
      .replace(/ş/g, "sh")
      .replace(/ç/g, "ch")
      .normalize("NFD")
      .replace(/[^a-z0-9]/g, "");
  const parts = [slug(name), slug(lastName)].filter(Boolean);
  return (parts.join(".") || "xodim").slice(0, 24);
}
