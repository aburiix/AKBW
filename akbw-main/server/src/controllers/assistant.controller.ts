import type { Request, Response } from "express";
import type Anthropic from "@anthropic-ai/sdk";
import { prisma } from "../db/client.js";
import {
  MAX_DAILY_LIMIT,
  MAX_THREAD_MESSAGES,
  MODEL,
  assistantEnabled,
  getDailyLimit,
  makeTitle,
  runTurn,
  setDailyLimit,
} from "../services/assistant.service.js";

type Lang = "uz" | "ru" | "en";
const langOf = (req: Request): Lang => {
  const l = String((req as any).languageCode || req.headers["accept-language"] || "uz").slice(0, 2);
  return l === "ru" || l === "en" ? l : "uz";
};

// Kun Toshkent vaqti (UTC+5) bo'yicha
function startOfDay(): Date {
  const off = 5 * 3600 * 1000;
  const d = new Date(Date.now() + off);
  d.setUTCHours(0, 0, 0, 0);
  return new Date(d.getTime() - off);
}
// Limit javob olingan xabarlar bo'yicha sanaladi: AI xato bersa (balans tugagan, band) — mijozning urinishi kuymaydi
const usedToday = (userId: string) =>
  prisma.assistantMessage.count({
    where: { role: "assistant", NOT: { ui: { equals: null as any } }, createdAt: { gte: startOfDay() }, thread: { userId } },
  });

// Anthropic balansi tugagan (oldindan to'langan kredit) — 400 + "credit balance is too low"
const isNoCredit = (e: any) => e?.status === 400 && /credit balance/i.test(String(e?.message ?? ""));

// ---------------- Umumiy chat: yordamçi funksiyalar ----------------
const VISIBLE = { NOT: { ui: { equals: null as any } } };
const MSG_SELECT = { id: true, role: true, ui: true, createdAt: true } as const;
type ThreadLite = { id: string; status: string; ai_enabled: boolean };

const sourceOf = (req: Request) => (String(req.body?.source ?? req.headers["x-client"] ?? "").toLowerCase() === "app" ? "app" : "site");

/** Mijozning joriy suhbati: oxirgi suhbat (yopilgan bölsa ham — yozsa qayta oçiladi) */
const currentThread = (userId: string) =>
  prisma.assistantThread.findFirst({ where: { userId }, orderBy: { updatedAt: "desc" } });

/** Holat xabari (mijoz ham, admin ham köradi; AI tarixiga kirmaydi) */
const systemMsg = (threadId: string, text: string) =>
  prisma.assistantMessage.create({ data: { threadId, role: "system", api: [] as any, ui: { text } as any } });

/** Operator kerak: holat WAITING, bir marta holat xabari */
async function toWaiting(t: ThreadLite, text = "Operator çaqirildi · tez orada şu yerda javob beradi") {
  if (t.status === "WAITING" || t.status === "OPERATOR") return t.status;
  await prisma.assistantThread.update({ where: { id: t.id }, data: { status: "WAITING" } });
  await systemMsg(t.id, text);
  return "WAITING";
}

async function productCard(productId: unknown, lang: Lang) {
  const id = Number(productId);
  if (!Number.isInteger(id) || id <= 0) return null;
  const p = await prisma.products.findFirst({
    where: { id, status: "PUBLISHED" },
    select: { id: true, price: true, product_images: true, translations: { select: { lang: true, name: true } }, factory: { select: { name: true } } },
  });
  const name = p?.translations.find((t) => t.lang === lang)?.name ?? p?.translations[0]?.name;
  if (!p || !name) return null;
  return { id: p.id, name, price: p.price, image: p.product_images?.[0] ?? "", brand: p.factory?.name ?? "AKBW" };
}

/** Claude tarixi: operator xabarlari "assistant" matni bölib kiradi, holat xabarlari kirmaydi */
function historyOf(rows: { role: string; api: unknown; ui: unknown }[]): Anthropic.Beta.BetaMessageParam[] {
  const out: Anthropic.Beta.BetaMessageParam[] = [];
  for (const r of rows) {
    if (r.role === "system") continue;
    if (r.role === "operator") {
      const ui = (r.ui ?? {}) as any;
      out.push({ role: "assistant", content: [{ type: "text", text: `[AKBW operatori ${ui.admin ?? ""}]: ${ui.text ?? ""}` }] });
      continue;
    }
    out.push({ role: r.role as "user" | "assistant", content: r.api as any });
  }
  // Claude tarixi mijoz xabari bilan boşlanişi kerak (operator birinçi yozgan bölişi mumkin)
  if (out[0]?.role === "assistant") out.unshift({ role: "user", content: [{ type: "text", text: "[Mijoz operatorni çaqirdi]" }] });
  return out;
}

const threadInfo = async (t: { id: string; title: string; status: string; ai_enabled: boolean; operator_id: number | null }) => {
  const op = t.operator_id ? await prisma.admins.findUnique({ where: { id: t.operator_id }, select: { name: true } }) : null;
  return { id: t.id, title: t.title, status: t.status, ai_enabled: t.ai_enabled, operator: op?.name ?? null };
};

export const getMe = async (req: Request, res: Response) => {
  const userId = req.user;
  const [limit, used, memories, threads] = await Promise.all([
    getDailyLimit(),
    usedToday(userId),
    prisma.assistantMemory.findMany({ where: { userId }, orderBy: { createdAt: "asc" }, select: { id: true, fact: true } }),
    prisma.assistantThread.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      take: 30,
      select: { id: true, title: true, updatedAt: true, status: true },
    }),
  ]);
  res.json({ ok: true, enabled: assistantEnabled(), limit, left: Math.max(0, limit - used), memories, threads });
};

/** Umumiy chat: joriy suhbat va uning xabarlari (bo'lmasa — thread: null) */
export const getCurrent = async (req: Request, res: Response) => {
  const t = await currentThread(req.user);
  if (!t) return res.json({ ok: true, enabled: assistantEnabled(), thread: null, messages: [] });
  const messages = await prisma.assistantMessage.findMany({ where: { threadId: t.id, ...VISIBLE }, orderBy: { id: "asc" }, select: MSG_SELECT });
  res.json({ ok: true, enabled: assistantEnabled(), thread: await threadInfo(t), messages });
};

/** Suhbat; ?after=<id> — faqat yangi xabarlar (operator javobini kutayotganda 5 soniyada bir söraladi) */
export const getThread = async (req: Request, res: Response) => {
  const thread = await prisma.assistantThread.findFirst({ where: { id: String(req.params.id), userId: req.user } });
  if (!thread) return res.status(404).json({ ok: false, message: "Topilmadi" });
  const after = Number(req.query.after);
  const rows = await prisma.assistantMessage.findMany({
    where: { threadId: thread.id, ...VISIBLE, ...(Number.isInteger(after) && after > 0 ? { id: { gt: after } } : {}) },
    orderBy: { id: "asc" },
    select: MSG_SELECT,
  });
  res.json({ ok: true, thread: await threadInfo(thread), messages: rows });
};

/** Mijoz «Operator bilan gaplaşiş» ni bosdi */
export const requestOperator = async (req: Request, res: Response) => {
  const userId = req.user;
  let t = req.body?.threadId
    ? await prisma.assistantThread.findFirst({ where: { id: String(req.body.threadId), userId } })
    : await currentThread(userId);
  if (!t) t = await prisma.assistantThread.create({ data: { userId, title: "Operator bilan suhbat", source: sourceOf(req) } });
  if (t.status === "CLOSED") t = await prisma.assistantThread.update({ where: { id: t.id }, data: { status: "AI" } });
  const status = await toWaiting(t, "Siz operatorni çaqirdingiz · tez orada şu yerda javob beradi");
  await prisma.assistantThread.update({ where: { id: t.id }, data: { last_customer_at: new Date() } });
  res.json({ ok: true, threadId: t.id, status });
};

export const deleteThread = async (req: Request, res: Response) => {
  const r = await prisma.assistantThread.deleteMany({ where: { id: String(req.params.id), userId: req.user } });
  res.json({ ok: r.count > 0 });
};

export const deleteMemory = async (req: Request, res: Response) => {
  const where = req.params.id ? { id: Number(req.params.id), userId: req.user } : { userId: req.user };
  const r = await prisma.assistantMemory.deleteMany({ where });
  res.json({ ok: true, deleted: r.count });
};

/**
 * Umumiy chat: mijoz xabari.
 * AI yoqilgan va holat "AI" bölsa — AI javob beradi (SSE stream).
 * Aks holda (operator kutilmoqda / operator olib bormoqda / AI söndirilgan / AI kaliti yöq / limit tugagan)
 * xabar saqlanadi va operatorga tuşadi: SSE "handoff" hodisasi.
 */
export const chat = async (req: Request, res: Response) => {
  const userId = req.user;
  const lang = langOf(req);
  const text = String(req.body?.message ?? "").trim().slice(0, 2000);
  if (!text) return res.status(400).json({ ok: false, code: "EMPTY", message: "Xabar bo'sh" });

  // Suhbat: berilgani, bo'lmasa joriysi, bo'lmasa yangisi (bitta umumiy chat)
  let thread =
    (req.body?.threadId ? await prisma.assistantThread.findFirst({ where: { id: String(req.body.threadId), userId } }) : null) ??
    (req.body?.newThread ? null : await currentThread(userId));
  if (!thread) thread = await prisma.assistantThread.create({ data: { userId, title: await makeTitle(text), source: sourceOf(req) } });
  if (thread.status === "CLOSED") {
    thread = await prisma.assistantThread.update({ where: { id: thread.id }, data: { status: "AI", ai_enabled: true, operator_id: null } });
  }

  const rows = await prisma.assistantMessage.findMany({ where: { threadId: thread.id }, orderBy: { id: "asc" } });
  if (rows.length >= MAX_THREAD_MESSAGES) {
    return res.status(409).json({ ok: false, code: "THREAD_FULL", message: "Suhbat juda uzun — yangi suhbat oching" });
  }

  // Mahsulot sahifasidan («Savol berish» yoki şu sahifada oçilgan chat)
  const product = await productCard(req.body?.productId, lang);
  const ask = Boolean(req.body?.ask); // «Bu mahsulot haqida savol berish» — kartoçka chatda körinadi
  const userUi: Record<string, unknown> = { text };
  if (product && ask) userUi.product = product;
  const now = new Date();
  await prisma.assistantThread.update({
    where: { id: thread.id },
    data: { last_customer_at: now, ...(product ? { product_id: product.id } : {}) },
  });

  // SSE
  res.status(200);
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();
  const emit = (event: string, data: unknown) => {
    if (!res.writableEnded) res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };
  const abort = new AbortController();
  res.on("close", () => abort.abort());
  emit("meta", { threadId: thread.id, title: thread.title, status: thread.status });
  const threadId = thread.id;

  const limit = await getDailyLimit();
  const used = await usedToday(userId);
  const reason = !assistantEnabled()
    ? "DISABLED"
    : !thread.ai_enabled || thread.status !== "AI"
      ? "OPERATOR"
      : used >= limit
        ? "LIMIT"
        : null;

  // AI javob bermaydi — xabar operatorga
  if (reason) {
    const apiContent: Anthropic.Beta.BetaContentBlockParam[] = [];
    if (product) apiContent.push({ type: "text", text: `[Kontekst: mijoz #${product.id} «${product.name}» (${product.price} so'm) mahsulot haqida yozmoqda]` });
    apiContent.push({ type: "text", text });
    await prisma.assistantMessage.create({ data: { threadId, role: "user", api: apiContent as any, ui: userUi as any } });
    const status = await toWaiting(thread);
    emit("handoff", { status, reason });
    emit("done", { left: Math.max(0, limit - used) });
    return res.end();
  }

  // Oldingi navbat vosita chaqiruvida uzilgan bo'lsa — javobsiz tool_use'larga xato natija qo'shamiz
  const history = historyOf(rows);
  const last = rows[rows.length - 1];
  const pending: Anthropic.Beta.BetaToolResultBlockParam[] = [];
  if (last?.role === "assistant" && Array.isArray(last.api)) {
    for (const b of last.api as any[]) {
      if (b?.type === "tool_use") pending.push({ type: "tool_result", tool_use_id: b.id, is_error: true, content: "Uzildi" });
    }
  }
  const content: Anthropic.Beta.BetaContentBlockParam[] = [...pending];
  if (product) {
    content.push({
      type: "text",
      text: ask
        ? `[Kontekst: mijoz #${product.id} «${product.name}» (${product.price} so'm, sotuvchi: ${product.brand}) mahsuloti haqida savol bermoqda]`
        : `[Kontekst: mijoz hozir #${product.id} «${product.name}» (${product.price} so'm) mahsulot sahifasini ko'ryapti]`,
    });
  }
  content.push({ type: "text", text });

  let handedOff = false;
  try {
    await runTurn({
      userId,
      threadId,
      lang,
      history,
      userContent: content,
      userUi,
      emit,
      signal: abort.signal,
      save: async (role, api, ui) => {
        await prisma.assistantMessage.create({ data: { threadId, role, api: api as any, ui: (ui ?? undefined) as any } });
      },
      onHandoff: async () => {
        handedOff = true;
      },
    });
    await prisma.assistantThread.update({ where: { id: threadId }, data: { updatedAt: new Date() } });
    if (handedOff) emit("handoff", { status: await toWaiting(thread), reason: "AI" });
    emit("done", { left: Math.max(0, limit - (await usedToday(userId))) });
  } catch (e: any) {
    if (!abort.signal.aborted) {
      console.error("[assistant] xato:", e?.status ?? "", e?.message ?? e);
      const code = isNoCredit(e)
        ? "NO_CREDIT"
        : e?.status === 429 || e?.status === 529
          ? "BUSY"
          : e?.status === 401
            ? "DISABLED"
            : "AI_ERROR";
      // AI javob bera olmadi — mijoz javobsiz qolmasin: operatorga ötkazamiz
      emit("handoff", { status: await toWaiting(thread), reason: code });
      emit("done", {});
    }
  } finally {
    if (!res.writableEnded) res.end();
  }
};

// ---------------- Admin: AI sozlamalari (kunlik limit) va sarf ----------------
function startOfMonth(): Date {
  const off = 5 * 3600 * 1000;
  const d = new Date(Date.now() + off);
  d.setUTCDate(1);
  d.setUTCHours(0, 0, 0, 0);
  return new Date(d.getTime() - off);
}
const repliesSince = (from: Date) =>
  prisma.assistantMessage.count({ where: { role: "assistant", NOT: { ui: { equals: null as any } }, createdAt: { gte: from } } });

export const adminGetSettings = async (_req: Request, res: Response) => {
  const [dailyLimit, today, month] = await Promise.all([getDailyLimit(), repliesSince(startOfDay()), repliesSince(startOfMonth())]);
  res.json({
    ok: true,
    dailyLimit,
    maxDailyLimit: MAX_DAILY_LIMIT,
    model: MODEL,
    enabled: assistantEnabled(),
    replies: { today, month },
  });
};

export const adminSetSettings = async (req: Request, res: Response) => {
  const n = Number(req.body?.dailyLimit);
  if (!Number.isInteger(n) || n < 0 || n > MAX_DAILY_LIMIT) {
    return res.status(400).json({ ok: false, message: `Limit 0 dan ${MAX_DAILY_LIMIT} gacha butun son bölsin` });
  }
  await setDailyLimit(n);
  res.json({ ok: true, dailyLimit: n });
};

// ---------------- Admin: Chatlar (barça suhbatlar, operator javobi) ----------------
const adminOf = (req: Request) => (req as any).admin as { id: number; name: string; lastName?: string };
const FILTERS = ["AI", "WAITING", "OPERATOR", "CLOSED"] as const;

export const adminListThreads = async (req: Request, res: Response) => {
  const q = String(req.query.q ?? "").trim();
  const f = String(req.query.status ?? "").toUpperCase();
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 40));
  const search: any = q
    ? {
        OR: [
          { title: { contains: q, mode: "insensitive" } },
          { user: { name: { contains: q, mode: "insensitive" } } },
          { user: { lastName: { contains: q, mode: "insensitive" } } },
          { user: { phone: { contains: q } } },
        ],
      }
    : {};
  const where: any = { ...search };
  if ((FILTERS as readonly string[]).includes(f)) where.status = f;
  if (f === "PRODUCT") where.product_id = { not: null };

  const [total, rows, grouped, productCount] = await Promise.all([
    prisma.assistantThread.count({ where }),
    prisma.assistantThread.findMany({
      where,
      // operator kutayotganlar tepada, keyin eng yangi
      orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        title: true,
        status: true,
        ai_enabled: true,
        product_id: true,
        source: true,
        createdAt: true,
        updatedAt: true,
        last_customer_at: true,
        admin_seen_at: true,
        operator: { select: { name: true } },
        user: { select: { id: true, name: true, lastName: true, phone: true } },
        _count: { select: { messages: { where: VISIBLE } } },
        messages: { where: VISIBLE, orderBy: { id: "desc" }, take: 1, select: { role: true, ui: true, createdAt: true } },
      },
    }),
    prisma.assistantThread.groupBy({ by: ["status"], where: search, _count: { _all: true } }),
    prisma.assistantThread.count({ where: { ...search, product_id: { not: null } } }),
  ]);
  const counts = { ALL: 0, AI: 0, WAITING: 0, OPERATOR: 0, CLOSED: 0, PRODUCT: productCount } as Record<string, number> & { ALL: number };
  for (const g of grouped) {
    counts[g.status] = g._count._all;
    counts.ALL += g._count._all;
  }
  res.json({
    ok: true,
    counts,
    meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    data: rows.map((t) => ({
      id: t.id,
      title: t.title,
      status: t.status,
      ai_enabled: t.ai_enabled,
      product_id: t.product_id,
      source: t.source,
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,
      operator: t.operator?.name ?? null,
      user: t.user,
      messageCount: t._count.messages,
      unread: Boolean(t.last_customer_at && (!t.admin_seen_at || t.last_customer_at > t.admin_seen_at)),
      last: t.messages[0]
        ? { role: t.messages[0].role, text: String((t.messages[0].ui as any)?.text ?? "").slice(0, 160), createdAt: t.messages[0].createdAt }
        : null,
    })),
  });
};

/** Yon menyu hisoblagiçi: operator kutayotgan suhbatlar */
export const adminChatCounts = async (_req: Request, res: Response) => {
  const waiting = await prisma.assistantThread.count({ where: { status: "WAITING" } });
  res.json({ ok: true, waiting });
};

export const adminGetThread = async (req: Request, res: Response) => {
  const thread = await prisma.assistantThread.findUnique({
    where: { id: String(req.params.id) },
    select: {
      id: true,
      title: true,
      status: true,
      ai_enabled: true,
      product_id: true,
      source: true,
      createdAt: true,
      updatedAt: true,
      operator: { select: { id: true, name: true } },
      user: { select: { id: true, name: true, lastName: true, phone: true, gender: true, createdAt: true, _count: { select: { orders: true } } } },
    },
  });
  if (!thread) return res.status(404).json({ ok: false, message: "Topilmadi" });
  const after = Number(req.query.after);
  const [messages, memories] = await Promise.all([
    prisma.assistantMessage.findMany({
      where: { threadId: thread.id, ...VISIBLE, ...(Number.isInteger(after) && after > 0 ? { id: { gt: after } } : {}) },
      orderBy: { id: "asc" },
      select: MSG_SELECT,
    }),
    prisma.assistantMemory.findMany({
      where: { userId: thread.user.id },
      orderBy: { createdAt: "asc" },
      select: { id: true, fact: true, createdAt: true },
    }),
  ]);
  await prisma.assistantThread.update({ where: { id: thread.id }, data: { admin_seen_at: new Date() } });
  res.json({ ok: true, thread, messages, memories });
};

/** Operator javobi: AI avtomatik töxtaydi, suhbat "OPERATOR" holatiga ötadi */
export const adminSendMessage = async (req: Request, res: Response) => {
  const admin = adminOf(req);
  const text = String(req.body?.text ?? "").trim().slice(0, 4000);
  if (!text) return res.status(400).json({ ok: false, message: "Xabar bo'sh" });
  const t = await prisma.assistantThread.findUnique({ where: { id: String(req.params.id) } });
  if (!t) return res.status(404).json({ ok: false, message: "Topilmadi" });
  if (t.operator_id !== admin.id) await systemMsg(t.id, `${admin.name} (AKBW operatori) suhbatga qöşildi`);
  const msg = await prisma.assistantMessage.create({
    data: { threadId: t.id, role: "operator", admin_id: admin.id, api: [{ type: "text", text }] as any, ui: { text, admin: admin.name } as any },
    select: MSG_SELECT,
  });
  await prisma.assistantThread.update({
    where: { id: t.id },
    data: { status: "OPERATOR", operator_id: admin.id, ai_enabled: false, admin_seen_at: new Date() },
  });
  res.json({ ok: true, message: msg });
};

/** AI ni yoqiş/öçiriş yoki suhbatni yopiş */
export const adminUpdateThread = async (req: Request, res: Response) => {
  const admin = adminOf(req);
  const t = await prisma.assistantThread.findUnique({ where: { id: String(req.params.id) } });
  if (!t) return res.status(404).json({ ok: false, message: "Topilmadi" });
  const data: any = {};
  if (req.body?.status === "CLOSED" && t.status !== "CLOSED") {
    data.status = "CLOSED";
    await systemMsg(t.id, "Suhbat yopildi · yana yozsangiz, qayta oçiladi");
  }
  if (typeof req.body?.ai_enabled === "boolean" && req.body.ai_enabled !== t.ai_enabled) {
    data.ai_enabled = req.body.ai_enabled;
    if (req.body.ai_enabled) {
      if (!data.status && t.status !== "CLOSED") data.status = "AI";
      data.operator_id = null;
      await systemMsg(t.id, "AI yordamçi qayta yoqildi");
    } else if (t.status === "AI") {
      data.status = "OPERATOR";
      data.operator_id = admin.id;
    }
  }
  const updated = await prisma.assistantThread.update({ where: { id: t.id }, data, select: { id: true, status: true, ai_enabled: true } });
  res.json({ ok: true, thread: updated });
};
