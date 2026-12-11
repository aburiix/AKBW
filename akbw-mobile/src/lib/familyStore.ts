import { useMemo } from 'react';
import { create } from 'zustand';
import { api } from './api';
import { useAuth } from './auth';
import { memberAge, memberAgeGroup, memberAgeMonths, type MemberLike } from './family';
import type { FamilyMember, User } from './types';

/** Tavsiya/filtr uchun a'zo: key — "self" yoki id */
export type Member = MemberLike & {
  key: string;
  id?: number;
  is_self?: boolean;
  name: string;
  relation?: FamilyMember['relation'];
  gender: 'FEMALE' | 'MALE';
  measured_by?: string | null;
  chest_cm?: number | null;
  waist_cm?: number | null;
  hips_cm?: number | null;
};

type State = {
  user: User | null;
  rows: FamilyMember[];
  loaded: boolean;
  /** profil va «Oilam»ni serverdan qayta oladi (kirmagan bo'lsa — tozalaydi) */
  load: () => Promise<void>;
  setUser: (u: User) => void;
};

export const useFamilyStore = create<State>((set) => ({
  user: null,
  rows: [],
  loaded: false,
  load: async () => {
    if (!useAuth.getState().token) {
      set({ user: null, rows: [], loaded: true });
      return;
    }
    try {
      const [me, fam] = await Promise.all([api.me(), api.family()]);
      set({ user: me.data, rows: fam.data ?? [], loaded: true });
    } catch {
      set({ loaded: true });
    }
  },
  setUser: (user) => set({ user }),
}));

/** «Men»: profildagi jins va tug'ilgan sana + o'zi kiritgan o'lchamlar */
export function selfMember(user: User | null, row: FamilyMember | undefined): Member | null {
  const g = user?.gender === 'male' ? 'MALE' : user?.gender === 'female' ? 'FEMALE' : row?.gender;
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

/** «Men» birinchi, keyin oila a'zolari */
export function useMembers() {
  const token = useAuth((s) => s.token);
  const { user, rows, loaded } = useFamilyStore();
  return useMemo(() => {
    if (!token) return { self: null, others: [] as Member[], all: [] as Member[], budget: [] as string[], userName: '', loaded };
    const self = selfMember(user, rows.find((r) => r.is_self));
    const others: Member[] = rows.filter((r) => !r.is_self).map((r) => ({ ...r, key: String(r.id) }));
    return { self, others, all: self ? [self, ...others] : others, budget: (user?.budget_tiers ?? []) as string[], userName: user?.name ?? '', loaded };
  }, [token, user, rows, loaded]);
}

type T = (uz: string, vars?: Record<string, string | number>) => string;

/** «7 yosh» yoki chaqaloqqa «8 oy» */
export function ageText(m: MemberLike, t: T): string | null {
  const y = memberAge(m);
  if (y === null) return null;
  if (y < 2) return t('{n} oy', { n: memberAgeMonths(m) ?? 0 });
  return t('{n} yosh', { n: y });
}

const REL: Record<string, string> = {
  SPOUSE: "Turmush o'rtog'im",
  CHILD_MALE: "O'g'lim",
  CHILD_FEMALE: 'Qizim',
  PARENT_MALE: 'Otam',
  PARENT_FEMALE: 'Onam',
  OTHER: 'Boshqa',
};
export const RELATION_LABEL: Record<string, string> = {
  SPOUSE: "Turmush o'rtog'im",
  CHILD: 'Farzandim',
  PARENT: 'Ota-onam',
  OTHER: 'Boshqa',
};

export function relationText(m: Member, t: T): string | null {
  if (m.is_self || !m.relation) return null;
  const k = m.relation === 'CHILD' || m.relation === 'PARENT' ? `${m.relation}_${m.gender}` : m.relation;
  return t(REL[k] ?? '');
}

/** «O'g'lim · 7 yosh · 128 sm · 31 poyabzal» */
export function memberSummary(m: Member, t: T): string {
  const kid = memberAgeGroup(m) !== 'ADULT';
  return [
    m.is_self ? t(m.gender === 'FEMALE' ? 'Ayol' : 'Erkak') : relationText(m, t),
    ageText(m, t),
    !kid && m.clothing_size ? m.clothing_size : null,
    m.height_cm ? `${m.height_cm} ${t('sm')}` : null,
    m.shoe_size ? t('{n} poyabzal', { n: m.shoe_size }) : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Chip uchun: «7 yosh · 128 sm» */
export function memberShort(m: Member, t: T): string {
  const kid = memberAgeGroup(m) !== 'ADULT';
  return [
    kid ? ageText(m, t) : relationText(m, t) || ageText(m, t),
    kid ? (m.height_cm ? `${m.height_cm} ${t('sm')}` : null) : m.clothing_size || null,
  ]
    .filter(Boolean)
    .join(' · ');
}

const AVATAR_BG = [
  'linear-gradient(160deg,#e2b4a2,#a87664)',
  'linear-gradient(160deg,#b3ada4,#77716a)',
  'linear-gradient(160deg,#f1dc9c,#c9ac62)',
  'linear-gradient(160deg,#b9c9dd,#7f94ae)',
  'linear-gradient(160deg,#fbf6ec,#dcd3c2)',
];
export const avatarBg = (i: number) => AVATAR_BG[i % AVATAR_BG.length]!;
