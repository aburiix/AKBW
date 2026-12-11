import type { IFamilyMember, IUser } from '@/shared/config/api/user/user.model';
import {
  memberAge,
  memberAgeGroup,
  memberAgeMonths,
  type MemberLike,
} from '@/shared/lib/family';

/** Tavsiya/filtr uchun a'zo: key — "self" yoki id */
export type Member = MemberLike & {
  key: string;
  id?: number;
  is_self?: boolean;
  name: string;
  relation?: IFamilyMember['relation'];
  gender: 'FEMALE' | 'MALE';
  measured_by?: string | null;
  chest_cm?: number | null;
  waist_cm?: number | null;
  hips_cm?: number | null;
};

/** «Men»: profildagi jins va tug'ilgan sana + o'zi kiritgan o'lchamlar */
export function selfMember(
  user: IUser | undefined,
  row: IFamilyMember | undefined,
): Member | null {
  const g =
    user?.gender === 'male'
      ? 'MALE'
      : user?.gender === 'female'
        ? 'FEMALE'
        : row?.gender;
  if (!g) return null;
  const birth = user?.birthDate ? new Date(user.birthDate) : null;
  return {
    ...(row ?? {}),
    key: 'self',
    id: row?.id,
    is_self: true,
    name: user?.name || row?.name || '',
    gender: g,
    birth_year: birth ? birth.getFullYear() : (row?.birth_year ?? null),
    birth_month: birth ? birth.getMonth() + 1 : (row?.birth_month ?? null),
  };
}

type T = (key: string, vars?: Record<string, string | number>) => string;

/** «7 yoş» yoki chaqaloqqa «8 oy» */
export function ageText(m: MemberLike, t: T): string | null {
  const y = memberAge(m);
  if (y === null) return null;
  if (y < 2) return t('months', { n: memberAgeMonths(m) ?? 0 });
  return t('years', { n: y });
}

/** «Öğlim», «Qizim», «Turmuş örtoğim»… */
export function relationText(m: Member, t: T): string | null {
  if (m.is_self) return null;
  if (!m.relation) return null;
  if (m.relation === 'CHILD' || m.relation === 'PARENT')
    return t(`rel_${m.relation}_${m.gender}`);
  return t(`rel_${m.relation}`);
}

/** Qisqa satr: «Öğlim · 7 yoş · 128 sm · 31 poyabzal» */
export function memberSummary(m: Member, t: T): string {
  const kid = memberAgeGroup(m) !== 'ADULT';
  return [
    m.is_self ? t(m.gender === 'FEMALE' ? 'woman' : 'man') : relationText(m, t),
    ageText(m, t),
    !kid && m.clothing_size ? m.clothing_size : null,
    m.height_cm ? `${m.height_cm} ${t('cm')}` : null,
    m.shoe_size ? t('shoe_short', { n: m.shoe_size }) : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Chip uchun juda qisqa: «7 yoş · 128 sm» */
export function memberShort(m: Member, t: T): string {
  const kid = memberAgeGroup(m) !== 'ADULT';
  return [
    kid ? ageText(m, t) : relationText(m, t) || ageText(m, t),
    kid
      ? m.height_cm
        ? `${m.height_cm} ${t('cm')}`
        : null
      : m.clothing_size || null,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Avatar ranglari (maketdagi doiralar) */
export const AVATAR_BG = [
  'linear-gradient(160deg,#e2b4a2,#a87664)',
  'linear-gradient(160deg,#b3ada4,#77716a)',
  'linear-gradient(160deg,#f1dc9c,#c9ac62)',
  'linear-gradient(160deg,#b9c9dd,#7f94ae)',
  'linear-gradient(160deg,#fbf6ec,#dcd3c2)',
];
export const avatarBg = (i: number) => AVATAR_BG[i % AVATAR_BG.length]!;
