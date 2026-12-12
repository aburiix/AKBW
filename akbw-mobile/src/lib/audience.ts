/**
 * Saytdagi client/src/shared/lib/audience.ts nusxasi + ilova yorliqlari.
 * «Kim uchun» va narx toifasi — katalog filtri (URL ↔ server parametrlari).
 * URL: /filters?who=kids&age=kid&sex=girl&tier=budget
 * Server: gender=FEMALE (uniseks ham chiqadi), age_group=KID, price_tier=BUDGET
 */

export const WHO = ['women', 'men', 'kids', 'baby'] as const;
export type Who = (typeof WHO)[number];

/** Bolalar ichidagi yosh: 2–7, 7–12, 12–17 */
export const KID_AGES = ['toddler', 'kid', 'teen'] as const;
export type KidAge = (typeof KID_AGES)[number];

export const SEXES = ['girl', 'boy'] as const;
export type Sex = (typeof SEXES)[number];

export const TIERS = ['budget', 'mid', 'premium'] as const;
export type Tier = (typeof TIERS)[number];

export type ProductGender = 'FEMALE' | 'MALE' | 'UNISEX';
export type AgeGroup = 'BABY' | 'TODDLER' | 'KID' | 'TEEN' | 'ADULT';
export type PriceTier = 'BUDGET' | 'MID' | 'PREMIUM';

export interface Audience {
  who: Who | null;
  age: KidAge | null;
  sex: Sex | null;
  tier: Tier | null;
}

const pick = <T extends string>(
  list: readonly T[],
  v: string | null,
): T | null => (v && (list as readonly string[]).includes(v) ? (v as T) : null);

/** URL'dan o'qiydi; noto'g'ri qiymatlar e'tiborsiz qoladi. Yosh/jins faqat «Bolalar»da. */
export function readAudience(sp: { get(k: string): string | null }): Audience {
  const who = pick(WHO, sp.get('who'));
  return {
    who,
    age: who === 'kids' ? pick(KID_AGES, sp.get('age')) : null,
    sex: who === 'kids' ? pick(SEXES, sp.get('sex')) : null,
    tier: pick(TIERS, sp.get('tier')),
  };
}

const KID_AGE_GROUP: Record<KidAge, AgeGroup> = {
  toddler: 'TODDLER',
  kid: 'KID',
  teen: 'TEEN',
};

/** Server so'rovi parametrlari */
export function audienceParams(a: Audience): {
  gender?: string;
  age_group?: string;
  price_tier?: string;
} {
  const out: { gender?: string; age_group?: string; price_tier?: string } = {};
  if (a.who === 'women')
    Object.assign(out, { gender: 'FEMALE', age_group: 'ADULT' });
  if (a.who === 'men')
    Object.assign(out, { gender: 'MALE', age_group: 'ADULT' });
  if (a.who === 'baby') out.age_group = 'BABY';
  if (a.who === 'kids') {
    out.age_group = a.age ? KID_AGE_GROUP[a.age] : 'TODDLER,KID,TEEN';
    if (a.sex) out.gender = a.sex === 'girl' ? 'FEMALE' : 'MALE';
  }
  if (a.tier) out.price_tier = a.tier.toUpperCase();
  return out;
}

export const audienceCount = (a: Audience) =>
  (a.who ? 1 : 0) + (a.age ? 1 : 0) + (a.sex ? 1 : 0) + (a.tier ? 1 : 0);

/** O'lcham turi: harfli (S, XL), raqamli (42), bo'y (128 sm) */
export type SizeGroup = 'letter' | 'number' | 'height' | 'other';

export function sizeGroup(name: string): SizeGroup {
  const n = name.trim();
  if (/\d\s*(sm|см|cm)$/i.test(n)) return 'height';
  if (/^\d+([.,]\d+)?$/.test(n)) return 'number';
  if (/^(X{0,3}S|M|X{0,4}L|\d?XL|\d?XS|ONE SIZE)$/i.test(n)) return 'letter';
  return 'other';
}

/** Bo'y (sm) → taxminiy yosh: [dan, gacha, birlik] */
const HEIGHT_AGE: [number, number, number, 'm' | 'y'][] = [
  [50, 0, 1, 'm'],
  [56, 1, 2, 'm'],
  [62, 2, 3, 'm'],
  [68, 3, 6, 'm'],
  [74, 6, 9, 'm'],
  [80, 9, 12, 'm'],
  [86, 1, 1.5, 'y'],
  [92, 1.5, 2, 'y'],
  [98, 2, 3, 'y'],
  [104, 3, 4, 'y'],
  [110, 4, 5, 'y'],
  [116, 5, 6, 'y'],
  [122, 6, 7, 'y'],
  [128, 7, 8, 'y'],
  [134, 8, 9, 'y'],
  [140, 9, 10, 'y'],
  [146, 10, 11, 'y'],
  [152, 11, 12, 'y'],
  [158, 12, 13, 'y'],
  [164, 13, 14, 'y'],
  [170, 14, 15, 'y'],
];

/** «128 sm» → { range: '7–8', unit: 'y' }; bo'y o'lchami bo'lmasa null */
export function heightAge(
  name: string,
): { range: string; unit: 'm' | 'y'; cm: number } | null {
  if (sizeGroup(name) !== 'height') return null;
  const cm = parseInt(name, 10);
  if (!Number.isFinite(cm)) return null;
  // eng yaqin qator
  let best = HEIGHT_AGE[0]!;
  for (const row of HEIGHT_AGE)
    if (Math.abs(row[0] - cm) < Math.abs(best[0] - cm)) best = row;
  const fmt = (x: number) => String(x).replace('.', ',');
  return { range: `${fmt(best[1])}–${fmt(best[2])}`, unit: best[3], cm };
}

/** Guruh bo'yicha: harfli → boshqa → raqamli → bo'y; raqamli va bo'y raqam bo'yicha, qolganlari asl tartibda */
export function sortSizes<T extends { name: string }>(list: T[]): T[] {
  const rank: Record<SizeGroup, number> = { letter: 0, other: 1, number: 2, height: 3 };
  return list
    .map((item, i) => {
      const g = sizeGroup(item.name);
      const v = g === 'number' || g === 'height' ? parseFloat(item.name) : i;
      return { item, r: rank[g], v };
    })
    .sort((a, b) => a.r - b.r || a.v - b.v)
    .map((x) => x.item);
}

/** O'zbekcha yorliqlar (t() orqali ru/en ga o'giriladi) */
/** Oila a'zosining yosh guruhi/jinsidan katalog filtri: chaqaloq / bolalar+yosh+jins / ayollar / erkaklar */
export function memberAudience(gender: 'FEMALE' | 'MALE', group: AgeGroup): Pick<Audience, 'who' | 'age' | 'sex'> {
  if (group === 'BABY') return { who: 'baby', age: null, sex: null };
  if (group === 'ADULT') return { who: gender === 'MALE' ? 'men' : 'women', age: null, sex: null };
  const age = (Object.keys(KID_AGE_GROUP) as KidAge[]).find((k) => KID_AGE_GROUP[k] === group)!;
  return { who: 'kids', age, sex: gender === 'MALE' ? 'boy' : 'girl' };
}

export const WHO_LABEL: Record<Who, string> = {
  women: 'Ayollar',
  men: 'Erkaklar',
  kids: 'Bolalar',
  baby: 'Chaqaloqlar',
};
export const KID_AGE_LABEL: Record<KidAge, string> = {
  toddler: '2–7 yosh',
  kid: '7–12 yosh',
  teen: '12–17 yosh',
};
export const SEX_LABEL: Record<Sex, string> = { girl: 'Qiz', boy: "O'g'il" };
export const TIER_LABEL: Record<Tier, string> = {
  budget: 'Hamyonbop',
  mid: 'Standart',
  premium: 'Premium',
};
export const TIER_SUB: Record<Tier, string> = {
  budget: 'qulay narx',
  mid: 'narx va sifat',
  premium: 'yuqori sifat',
};
export const GENDER_LABEL: Record<ProductGender, string> = {
  FEMALE: 'Ayollar',
  MALE: 'Erkaklar',
  UNISEX: 'Hamma uchun',
};
export const KID_GENDER_LABEL: Record<'FEMALE' | 'MALE', string> = {
  FEMALE: 'Qizlar',
  MALE: "O'g'il bolalar",
};
export const AGE_LABEL: Record<AgeGroup, string> = {
  BABY: 'Chaqaloqlar, 0–2',
  TODDLER: '2–7 yosh',
  KID: '7–12 yosh',
  TEEN: '12–17 yosh',
  ADULT: 'Kattalar',
};

/** Mahsulot uchun «Kim uchun» yorlig'i (bolalar kiyimida «Qizlar» / «O'g'il bolalar») */
export function genderLabelOf(gender: ProductGender | null | undefined, ages: AgeGroup[] = []): string | null {
  if (!gender) return null;
  const kidsOnly = ages.length > 0 && !ages.includes('ADULT');
  return gender !== 'UNISEX' && kidsOnly ? KID_GENDER_LABEL[gender] : GENDER_LABEL[gender];
}
