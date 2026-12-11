/**
 * Nusxa: server/src/utils/family.util.ts (o'zgartirsangiz — u yerda ham). «Oilam»: oila a'zosidan katalog filtri va mos o'lcham. Toza funksiyalar, import yo'q —
 * sayt (client/src/shared/lib/family.ts) va ilova (akbw-mobile/src/lib/family.ts) shu faylning nusxasini ishlatadi.
 * Testlar: test/family.test.ts.
 */

export type MemberGender = 'FEMALE' | 'MALE';
export type MemberAgeGroup = 'BABY' | 'TODDLER' | 'KID' | 'TEEN' | 'ADULT';

export interface MemberLike {
  gender: MemberGender | string;
  birth_year?: number | null;
  birth_month?: number | null;
  height_cm?: number | null;
  clothing_size?: string | null;
  shoe_size?: string | null;
}

export interface SizeLike {
  id: number;
  name: string;
}

export interface ProductLike {
  gender?: string | null;
  age_groups?: string[] | null;
  sizes?: SizeLike[] | null;
}

/** Yosh guruhi chegaralari (yil): from ≤ yosh < to — server audience.util bilan bir xil */
const AGE_TO: [MemberAgeGroup, number][] = [
  ['BABY', 2],
  ['TODDLER', 7],
  ['KID', 12],
  ['TEEN', 18],
  ['ADULT', 200],
];

/** To'liq yosh (yil); tug'ilgan oy yo'q bo'lsa — yanvar deb olinadi. Yil yo'q — null. */
export function memberAge(m: MemberLike, now = new Date()): number | null {
  if (!m.birth_year) return null;
  const month =
    m.birth_month && m.birth_month >= 1 && m.birth_month <= 12
      ? m.birth_month
      : 1;
  let y = now.getFullYear() - m.birth_year;
  if (now.getMonth() + 1 < month) y--;
  return Math.max(0, y);
}

/** Yosh (oyda) — chaqaloqlar uchun «8 oy» deb ko'rsatish */
export function memberAgeMonths(
  m: MemberLike,
  now = new Date(),
): number | null {
  if (!m.birth_year) return null;
  const month =
    m.birth_month && m.birth_month >= 1 && m.birth_month <= 12
      ? m.birth_month
      : 1;
  return Math.max(
    0,
    (now.getFullYear() - m.birth_year) * 12 + (now.getMonth() + 1 - month),
  );
}

export function ageGroupOfYears(years: number): MemberAgeGroup {
  for (const [g, to] of AGE_TO) if (years < to) return g;
  return 'ADULT';
}

/** A'zoning yosh guruhi; yoshi noma'lum — kattalar */
export function memberAgeGroup(
  m: MemberLike,
  now = new Date(),
): MemberAgeGroup {
  const age = memberAge(m, now);
  return age === null ? 'ADULT' : ageGroupOfYears(age);
}

const norm = (s: string) => s.trim().toUpperCase().replace(/\s+/g, ' ');
const heightOf = (name: string) =>
  /\d\s*(sm|см|cm)$/i.test(name.trim()) ? parseInt(name, 10) : null;
const isNumber = (name: string) => /^\d+([.,]\d+)?$/.test(name.trim());

/**
 * Bo'y bo'yicha o'lcham: bo'ydan kichik bo'lmagan eng yaqin («128 sm» bo'yga 128; 131 ga — 134, biroz erkin).
 * Hammasidan baland bo'lsa — eng kattasi.
 */
export function heightSize<T extends SizeLike>(
  heightCm: number,
  sizes: T[],
): { size: T; roomy: boolean } | null {
  const hs = sizes
    .map((s) => ({ s, cm: heightOf(s.name) }))
    .filter((x): x is { s: T; cm: number } => x.cm !== null)
    .sort((a, b) => a.cm - b.cm);
  if (!hs.length) return null;
  const hit = hs.find((x) => x.cm >= heightCm) ?? hs[hs.length - 1]!;
  return { size: hit.s, roomy: hit.cm - heightCm >= 4 };
}

/** A'zoga mos o'lchamlar (katalog filtri uchun): bo'y + kiyim harfi + poyabzal */
export function memberSizeIds(
  m: MemberLike,
  sizes: SizeLike[],
  now = new Date(),
): number[] {
  const ids = new Set<number>();
  const kid = memberAgeGroup(m, now) !== 'ADULT';
  if (m.height_cm && kid) {
    const h = heightSize(m.height_cm, sizes);
    if (h) ids.add(h.size.id);
  }
  if (m.clothing_size) {
    const want = norm(m.clothing_size);
    for (const s of sizes)
      if (!heightOf(s.name) && !isNumber(s.name) && norm(s.name) === want)
        ids.add(s.id);
  }
  if (m.shoe_size) {
    const want = parseFloat(m.shoe_size.replace(',', '.'));
    for (const s of sizes)
      if (isNumber(s.name) && parseFloat(s.name.replace(',', '.')) === want)
        ids.add(s.id);
  }
  return [...ids];
}

/** Server so'rovi: /product?gender=…&age_group=…&size_id=… */
export function memberParams(
  m: MemberLike,
  sizes: SizeLike[] = [],
  now = new Date(),
): { gender: string; age_group: string; size_id?: string } {
  const g = memberAgeGroup(m, now);
  const out: { gender: string; age_group: string; size_id?: string } = {
    gender: m.gender === 'MALE' ? 'MALE' : 'FEMALE',
    // chaqaloq — jinsidan qat'i nazar BABY (uniseks ko'p)
    age_group: g,
  };
  const ids = memberSizeIds(m, sizes, now);
  if (ids.length) out.size_id = ids.join(',');
  return out;
}

/** Mahsulot shu a'zoga mosmi: jins (uniseks/belgilanmagan — hammaga) va yosh guruhi */
export function productFitsMember(
  p: ProductLike,
  m: MemberLike,
  now = new Date(),
): boolean {
  const g = p.gender;
  if (g && g !== 'UNISEX' && g !== m.gender) return false;
  const ages = p.age_groups ?? [];
  return ages.length === 0 || ages.includes(memberAgeGroup(m, now));
}

/** Mahsulotning o'lchamlaridan shu a'zoga eng mosi; topilmasa null */
export function fitSize<T extends SizeLike>(
  productSizes: T[],
  m: MemberLike,
  now = new Date(),
): { size: T; roomy: boolean } | null {
  if (!productSizes.length) return null;
  if (m.height_cm && memberAgeGroup(m, now) !== 'ADULT') {
    const h = heightSize(m.height_cm, productSizes);
    if (h) return h;
  }
  if (m.clothing_size) {
    const want = norm(m.clothing_size);
    const s = productSizes.find((x) => norm(x.name) === want);
    if (s) return { size: s, roomy: false };
  }
  if (m.shoe_size) {
    const want = parseFloat(m.shoe_size.replace(',', '.'));
    const s = productSizes.find(
      (x) => isNumber(x.name) && parseFloat(x.name.replace(',', '.')) === want,
    );
    if (s) return { size: s, roomy: false };
  }
  return null;
}
