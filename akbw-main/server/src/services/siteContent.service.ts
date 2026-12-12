/**
 * Saytdagi tahrirlanadigan matnlar (AppSetting'da JSON). Hozircha: bosh sahifa «AKBW haqida» paneli.
 * Bo'sh maydon — sayt/ilova o'zining standart matnini ko'rsatadi.
 */
import { prisma } from "../db/client.js";

export const LANGS = ["uz", "ru", "en"] as const;
export type Lang = (typeof LANGS)[number];
export type HomeIntroLang = { kicker: string; title: string; text: string; points: [string, string, string] };
/** image — juftlik örnidagi fonsiz PNG (bo'sh — standart rasm) */
export type HomeIntro = Record<Lang, HomeIntroLang> & { image: string };
/** Faqat bizning yuklangan rasm manzili qabul qilinadi */
export const IMAGE_RE = /^https:\/\/[a-z0-9.-]+(:\d+)?\/uploads\/home-intro-\d+-\d+\.png$/;

const KEY = "home_intro";
export const LIMITS = { kicker: 40, title: 80, text: 400, point: 60 } as const;

const empty = (): HomeIntroLang => ({ kicker: "", title: "", text: "", points: ["", "", ""] });
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");

/** Kelgan ma'lumotni xavfsiz shaklga keltiradi (notanish maydonlar tashlanadi, uzunlik çeklanadi) */
export function cleanHomeIntro(input: unknown): HomeIntro {
  const src = (input && typeof input === "object" ? input : {}) as Record<string, any>;
  const out = { image: typeof src.image === "string" && IMAGE_RE.test(src.image) ? src.image : "" } as HomeIntro;
  for (const l of LANGS) {
    const v = src[l] && typeof src[l] === "object" ? src[l] : {};
    const pts = Array.isArray(v.points) ? v.points : [];
    out[l] = {
      kicker: str(v.kicker, LIMITS.kicker),
      title: str(v.title, LIMITS.title),
      text: typeof v.text === "string" ? v.text.trim().slice(0, LIMITS.text) : "",
      points: [0, 1, 2].map((i) => str(pts[i], LIMITS.point)) as [string, string, string],
    };
  }
  return out;
}

let cache: { value: HomeIntro; at: number } | null = null;

export async function getHomeIntro(): Promise<HomeIntro> {
  if (cache && Date.now() - cache.at < 30_000) return cache.value;
  const row = await prisma.appSetting.findUnique({ where: { key: KEY } });
  let value: HomeIntro;
  try {
    value = cleanHomeIntro(row ? JSON.parse(row.value) : {});
  } catch {
    value = { uz: empty(), ru: empty(), en: empty(), image: "" };
  }
  cache = { value, at: Date.now() };
  return value;
}

export async function setHomeIntro(input: unknown): Promise<HomeIntro> {
  const value = cleanHomeIntro(input);
  const json = JSON.stringify(value);
  await prisma.appSetting.upsert({ where: { key: KEY }, create: { key: KEY, value: json }, update: { value: json } });
  cache = { value, at: Date.now() };
  return value;
}

/** Faqat rasmni almashtiradi (matnlar o'zgarmaydi) */
export async function setHomeIntroImage(url: string): Promise<HomeIntro> {
  const cur = await getHomeIntro();
  return setHomeIntro({ ...cur, image: url });
}
