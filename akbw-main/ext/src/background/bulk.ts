import type { PageCandidates } from "@/types/product";
import { importRaw } from "@/services/api";
import { pingTab, sendToTab } from "@/services/messaging";
import { storage } from "@/storage";
import { toErrorMessage } from "@/utils/errors";

/**
 * Ommaviy import: havolalar ro'yxatini birma-bir fon tabida ochadi, sahifadan nom/narx/tavsif/rasmlarni
 * avtomatik oladi va serverga yuboradi (server qoralama yaratadi). Sahifa sizning brauzeringizda ochilgani
 * uchun 1688/Taobao kabi botlarni bloklaydigan saytlar ham ishlaydi (siz kirgan bo'lsangiz).
 * Holat chrome.storage'da (bulkJob) — popup yopilsa ham davom etadi, xizmat ishchisi uxlab qolsa qayta tiklanadi.
 */

export type BulkItemStatus = "pending" | "working" | "ok" | "error" | "skipped";

export interface BulkItem {
  url: string;
  status: BulkItemStatus;
  message?: string;
  productId?: number;
}

export interface BulkJob {
  running: boolean;
  categoryIds: number[];
  items: BulkItem[];
  startedAt: string;
}

const KEY = "bulkJob";
const PAGE_TIMEOUT_MS = 45_000;
const SETTLE_MS = 3_500; // lazy-load rasmlar va narx skriptlari uchun
const PAUSE_BETWEEN_MS = 2_500; // saytni bosmaslik uchun
const MAX_IMAGES = 10;

export async function getBulkJob(): Promise<BulkJob | null> {
  const r = await chrome.storage.local.get(KEY);
  return (r[KEY] as BulkJob | undefined) ?? null;
}

async function saveJob(job: BulkJob): Promise<void> {
  await chrome.storage.local.set({ [KEY]: job });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function parseUrls(text: string): string[] {
  const found = text.match(/https?:\/\/[^\s"'<>]+/g) ?? [];
  return [...new Set(found.map((u) => u.replace(/[),.;]+$/, "")))].slice(0, 200);
}

export async function startBulk(urls: string[], categoryIds: number[]): Promise<void> {
  const current = await getBulkJob();
  if (current?.running) throw new Error("Ommaviy import allaqachon ishlayapti.");
  await saveJob({
    running: true,
    categoryIds,
    items: urls.map((url) => ({ url, status: "pending" })),
    startedAt: new Date().toISOString(),
  });
  void runBulk();
}

export async function stopBulk(): Promise<void> {
  const job = await getBulkJob();
  if (!job) return;
  job.running = false;
  job.items = job.items.map((i) => (i.status === "pending" || i.status === "working" ? { ...i, status: "skipped", message: "To'xtatildi" } : i));
  await saveJob(job);
}

let looping = false;

/** Navbatdagi havolalarni ishlaydi (bir vaqtda bitta sikl) */
export async function runBulk(): Promise<void> {
  if (looping) return;
  looping = true;
  try {
    for (;;) {
      const job = await getBulkJob();
      if (!job?.running) return;
      // uxlab qolgan "working" bandini qayta navbatga qo'yamiz
      const idx = job.items.findIndex((i) => i.status === "working" || i.status === "pending");
      if (idx < 0) {
        job.running = false;
        await saveJob(job);
        return;
      }
      job.items[idx] = { ...job.items[idx]!, status: "working", message: "Sahifa ochilmoqda…" };
      await saveJob(job);

      let result: BulkItem;
      try {
        result = await processOne(job.items[idx]!.url, job.categoryIds);
      } catch (error) {
        result = { url: job.items[idx]!.url, status: "error", message: toErrorMessage(error) };
      }

      const latest = await getBulkJob();
      if (!latest) return;
      latest.items[idx] = result;
      await saveJob(latest);
      // kirish muddati tugasa — qolganini davom ettirishning ma'nosi yo'q
      if (result.status === "error" && /qayta kiring|Avval kiring/i.test(result.message ?? "")) {
        await stopBulk();
        return;
      }
      await sleep(PAUSE_BETWEEN_MS);
    }
  } finally {
    looping = false;
  }
}

async function waitForLoad(tabId: number): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(listener);
      reject(new Error("Sahifa 45 soniyada ochilmadi"));
    }, PAGE_TIMEOUT_MS);
    const listener = (id: number, info: chrome.tabs.TabChangeInfo) => {
      if (id === tabId && info.status === "complete") {
        clearTimeout(timer);
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }
    };
    chrome.tabs.onUpdated.addListener(listener);
  });
}

async function extract(tabId: number): Promise<PageCandidates | null> {
  if (!(await pingTab(tabId))) {
    await chrome.scripting.executeScript({ target: { tabId }, files: ["content.js"] });
  }
  const r = await sendToTab(tabId, { type: "EXTRACT_CANDIDATES" });
  return r && r.type === "EXTRACT_CANDIDATES_RESULT" ? r.candidates : null;
}

async function processOne(url: string, categoryIds: number[]): Promise<BulkItem> {
  const tab = await chrome.tabs.create({ url, active: false });
  if (typeof tab.id !== "number") throw new Error("Tab ochilmadi");
  try {
    await waitForLoad(tab.id);
    await sleep(SETTLE_MS);
    const c = await extract(tab.id);
    // avtomatik tanlov: har bir maydonning eng ishonchli (birinchi) nomzodi
    const title = c?.title[0]?.value ?? "";
    const price = c?.price[0]?.value ?? "";
    const description = c?.description[0]?.value ?? "";
    // 1688: mahsulotning o'z galereyasi; boshqa saytlar: sahifadagi eng katta rasmlar
    const images = (c?.extra?.gallery?.length ? c.extra.gallery : c?.images ?? []).slice(0, MAX_IMAGES);
    const missing = [!title && "nom", !price && "narx", !images.length && "rasm"].filter(Boolean);
    if (missing.length) {
      return { url, status: "error", message: `Sahifadan topilmadi: ${missing.join(", ")} — bu havolani qo'lda import qiling` };
    }
    const settings = await storage.getSettings();
    const r = await importRaw(
      {
        url,
        title,
        price,
        description,
        images,
        categories: categoryIds,
        ...(c?.extra?.skuText ? { sku_text: c.extra.skuText } : {}),
        ...(c?.extra?.weightKg ? { weight_kg: c.extra.weightKg } : {}),
      },
      settings,
    );
    const warn = r.warnings?.length ? ` (${r.warnings.length} ta ogohlantirish)` : "";
    return { url, status: "ok", productId: r.id, message: `#${r.id} ${r.name} — ${r.price.toLocaleString("ru-RU")} söm${warn}` };
  } finally {
    await chrome.tabs.remove(tab.id).catch(() => {});
  }
}
