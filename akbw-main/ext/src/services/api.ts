import type { Catalog, CategoryNode, CatalogItem, ImportPayload } from "@/types/product";
import type { AppSettings } from "@/types/settings";
import { ApiError } from "@/utils/errors";
import { storage } from "@/storage";
import { ADMIN_LOGIN_ENDPOINT, CATALOG_ENDPOINTS, IMPORT_ENDPOINT, IMPORT_TIMEOUT_MS, PRICE_PREVIEW_ENDPOINT, PRODUCT_ENDPOINT } from "@/constants";

export interface ImportResult {
  ok: boolean;
  message?: string;
  data?: unknown;
}

function parseErrorMessage(body: unknown, fallback: string): string {
  if (body && typeof body === "object") {
    const record = body as Record<string, unknown>;
    if (typeof record.message === "string") return record.message;
    if (record.error && typeof record.error === "object") {
      const error = record.error as Record<string, unknown>;
      if (typeof error.message === "string") return error.message;
    }
  }
  return fallback;
}

async function request(
  baseUrl: string,
  path: string,
  init: RequestInit = {},
  timeoutMs: number = IMPORT_TIMEOUT_MS,
): Promise<unknown> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      ...init,
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ApiError("TIMEOUT", "", undefined);
    }
    throw new ApiError("NO_INTERNET", "", undefined);
  } finally {
    clearTimeout(timeoutId);
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new ApiError("INVALID_RESPONSE", "", response.status);
  }

  if (!response.ok) {
    const message = parseErrorMessage(
      body,
      `Server xatolik qaytardi (HTTP ${response.status})`,
    );
    throw new ApiError("HTTP", message, response.status);
  }

  return body;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value && typeof value === "object") {
    return value as Record<string, unknown>;
  }
  return null;
}

function normalizeItems(body: unknown): CatalogItem[] {
  if (!Array.isArray(body)) return [];
  const items: CatalogItem[] = [];
  for (const entry of body) {
    const record = asRecord(entry);
    if (record && typeof record.id === "number") {
      items.push({ id: record.id, name: String(record.name ?? "") });
    }
  }
  return items;
}

function normalizeCategories(body: unknown): CategoryNode[] {
  if (!Array.isArray(body)) return [];
  const map = new Map<number, CategoryNode>();
  for (const entry of body) {
    const record = asRecord(entry);
    if (!record || typeof record.id !== "number") continue;
    map.set(record.id, {
      id: record.id,
      name: String(record.name ?? ""),
      parentId:
        typeof record.parentId === "number" ? record.parentId : null,
      children: [],
    });
  }
  const roots: CategoryNode[] = [];
  for (const node of map.values()) {
    const parent = node.parentId !== null ? map.get(node.parentId) : undefined;
    if (parent) {
      parent.children!.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

export async function fetchCatalog(settings: AppSettings): Promise<Catalog> {
  const baseUrl = settings.backendUrl.trim().replace(/\/+$/, "");
  if (!baseUrl) {
    throw new ApiError("NOT_CONFIGURED", "", undefined);
  }

  const headers = { "Accept-Language": settings.language };
  const [categories, sizes, colors] = await Promise.all([
    request(baseUrl, CATALOG_ENDPOINTS.categories, { headers }),
    request(baseUrl, CATALOG_ENDPOINTS.sizes, { headers }),
    request(baseUrl, CATALOG_ENDPOINTS.colors, { headers }),
  ]);

  return {
    categories: normalizeCategories(categories),
    sizes: normalizeItems(sizes),
    colors: normalizeItems(colors),
  };
}

export async function createProduct(
  payload: ImportPayload,
  settings: AppSettings,
  token?: string,
): Promise<ImportResult> {
  const baseUrl = settings.backendUrl.trim().replace(/\/+$/, "");
  if (!baseUrl) {
    throw new ApiError("NOT_CONFIGURED", "", undefined);
  }

  const body = await request(baseUrl, PRODUCT_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept-Language": settings.language,
      ...(token && token.trim()
        ? { Authorization: `Bearer ${token.trim()}` }
        : {}),
    },
    body: JSON.stringify(payload),
  });

  return {
    ok: true,
    message: parseErrorMessage(body, "Mahsulot muvaffaqiyatli qo'shildi"),
    data: body,
  };
}

/** POST /api/admin/login and return the JWT. */
export async function adminLogin(
  baseUrl: string,
  phone: string,
  password: string,
): Promise<string> {
  const body = await request(baseUrl, ADMIN_LOGIN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ phone, password }),
  });

  const record = asRecord(body);
  const token = record?.token;
  if (typeof token !== "string" || token.trim() === "") {
    throw new ApiError(
      "INVALID_RESPONSE",
      "Login so'rovi muvaffaqiyatli bo'ldi, ammo javobda token topilmadi.",
    );
  }
  return token.trim();
}

/**
 * Import so'rovlari uchun token:
 * 1) Sozlamalarda qo'lda kiritilgan JWT;
 * 2) Sozlamalar → "Admin hisobi" orqali kirilganda saqlangan token.
 * Parol hech qayerda saqlanmaydi. Token muddati tugasa — qayta kirish so'raladi.
 */
export async function ensureAuthToken(settings: AppSettings): Promise<string> {
  const manual = settings.token.trim();
  if (manual) return manual;
  const cached = (await storage.getAuthToken()).trim();
  if (cached) return cached;
  throw new ApiError(
    "NOT_CONFIGURED",
    "Avval kiring: Sozlamalar → «Admin hisobi» (telefon va parol).",
    undefined,
  );
}

export interface RawImport {
  url: string;
  title: string;
  description: string;
  price: string;
  images: string[];
  sku_text?: string;
  weight_kg?: number;
  categories?: number[];
  sizes?: number[];
  colors?: number[];
}

export interface ServerImportResult {
  ok: boolean;
  id: number;
  price: number;
  name: string;
  images: number;
  warnings: string[];
  message: string;
  breakdown?: Record<string, unknown>;
}

function baseOf(settings: AppSettings): string {
  const baseUrl = settings.backendUrl.trim().replace(/\/+$/, "");
  if (!baseUrl) throw new ApiError("NOT_CONFIGURED", "", undefined);
  return baseUrl;
}

/**
 * Xom ma'lumotni serverga yuboradi. Narx (kurs + kargo + ustama), tarjima (AI) va rasmlarni
 * ko'chirish serverda bajariladi; mahsulot QORALAMA bo'lib saqlanadi.
 */
export async function importRaw(
  raw: RawImport,
  settings: AppSettings,
): Promise<ServerImportResult> {
  const token = await ensureAuthToken(settings);
  try {
    return (await request(
      baseOf(settings),
      IMPORT_ENDPOINT,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(raw),
      },
      180_000,
    )) as ServerImportResult;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      await storage.clearAuthToken();
      throw new ApiError(
        "HTTP",
        "Kirish muddati tugadi. Sozlamalar → «Admin hisobi» orqali qayta kiring.",
        401,
      );
    }
    throw error;
  }
}

/** Server formulasi bo'yicha yakuniy narxni oldindan ko'rsatish */
export async function previewPrice(
  price: string,
  settings: AppSettings,
  weightKg: number | null = null,
): Promise<number | null> {
  try {
    const token = await ensureAuthToken(settings);
    const body = asRecord(
      await request(baseOf(settings), PRICE_PREVIEW_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ price, ...(weightKg ? { weight_kg: weightKg } : {}) }),
      }, 15_000),
    );
    return typeof body?.price === "number" ? body.price : null;
  } catch {
    return null;
  }
}
