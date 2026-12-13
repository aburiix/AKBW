/**
 * Mahsulot kim uchun: jins va yosh guruhlari.
 * Qiymatlar va taxmin qoidasi server bilan bir xil: server/src/utils/audience.util.ts
 */

export type Gender = 'FEMALE' | 'MALE' | 'UNISEX';
export type AgeGroup = 'BABY' | 'TODDLER' | 'KID' | 'TEEN' | 'ADULT';

export const GENDER_OPTIONS: { value: Gender; label: string }[] = [
  { value: 'FEMALE', label: 'Ayollar / qizlar' },
  { value: 'MALE', label: 'Erkaklar / öğil bolalar' },
  { value: 'UNISEX', label: 'Uniseks (hammaga)' },
];

export const AGE_OPTIONS: { value: AgeGroup; label: string; hint: string }[] = [
  { value: 'BABY', label: 'Çaqaloq', hint: '0–2 yoş' },
  { value: 'TODDLER', label: 'Kiçik bola', hint: '2–7 yoş' },
  { value: 'KID', label: 'Bola', hint: '7–12 yoş' },
  { value: 'TEEN', label: 'Ösmir', hint: '12–17 yoş' },
  { value: 'ADULT', label: 'Kattalar', hint: '18+' },
];

export const AGE_ORDER = AGE_OPTIONS.map((a) => a.value);

const TAG_BY_NAME: Record<
  string,
  'WOMAN' | 'MAN' | 'GIRL' | 'BOY' | 'BABY' | 'KID'
> = {
  ayollar: 'WOMAN',
  erkaklar: 'MAN',
  qizlar: 'GIRL',
  'öğil bolalar': 'BOY',
  çaqaloqlar: 'BABY',
  bolalar: 'KID',
  'bodi va kombinezonlar': 'BABY',
};

/** Tanlangan kategoriyalardan taxmin (sotuvchi keyin özgartira oladi) */
export function inferAudience(
  cats: { name: string; parentName?: string | null }[],
): { gender: Gender | null; age_groups: AgeGroup[] } {
  const tags = new Set<string>();
  for (const c of cats) {
    const t =
      TAG_BY_NAME[c.name.trim().toLowerCase()] ??
      (c.parentName
        ? TAG_BY_NAME[c.parentName.trim().toLowerCase()]
        : undefined);
    if (t) tags.add(t);
  }
  if (!tags.size) return { gender: null, age_groups: [] };
  const f = tags.has('WOMAN') || tags.has('GIRL');
  const m = tags.has('MAN') || tags.has('BOY');
  const gender: Gender =
    f && m ? 'UNISEX' : f ? 'FEMALE' : m ? 'MALE' : 'UNISEX';
  const ages = new Set<AgeGroup>();
  if (tags.has('BABY')) ages.add('BABY');
  if (tags.has('GIRL') || tags.has('BOY') || tags.has('KID')) {
    ages.add('TODDLER');
    ages.add('KID');
  }
  if (tags.has('WOMAN') || tags.has('MAN')) ages.add('ADULT');
  return { gender, age_groups: AGE_ORDER.filter((a) => ages.has(a)) };
}

/** Ölçamlar guruhi (uzun röyxatni böliş uçun): harfli, raqamli, bolalar böyi (sm) */
export function sizeGroup(
  name: string,
): 'letter' | 'height' | 'number' | 'other' {
  if (/\d\s*(sm|см|cm)$/i.test(name.trim())) return 'height';
  if (/^\d+(\.\d+)?$/.test(name.trim())) return 'number';
  if (/^(\d?X{0,3}[SL]|M|XXS|XS|\dXL)$/i.test(name.trim())) return 'letter';
  return 'other';
}

export const SIZE_GROUP_LABEL: Record<ReturnType<typeof sizeGroup>, string> = {
  letter: 'Harfli',
  number: 'Raqamli (kiyim va poyabzal)',
  height: 'Bolalar — böy böyiça',
  other: 'Boşqa',
};
