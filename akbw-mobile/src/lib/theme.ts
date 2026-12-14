import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMemo } from 'react';
import { Platform, useColorScheme } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * AKBW v5 dizayn tizimi — sayt (akbw.uz) va admin panel bilan bir xil palitra.
 * Tungi rejim — asosiy; kunduzgi — admin paneldagi "Kunduzgi" palitra.
 */
export type Palette = {
  scheme: 'dark' | 'light';
  bg: string; // sahifa foni
  s1: string; // kartochka / yuza
  s2: string; // ichki yuza, rasm o'rni
  s3: string;
  text: string;
  mute: string;
  mute2: string;
  line: string;
  line2: string;
  ivory: string; // asosiy tugma foni (tungi: fil suyagi, kunduzgi: qora)
  onIvory: string; // shu tugma ustidagi matn
  bronze: string;
  star: string;
  ok: string;
  sale: string;
  info: string;
  glow: string; // sahifa foni: markazdan çetga radial gradient
  glass: string; // shisha panel foni
  heroBg: string;
  panelBg: string; // bosh sahifa «AKBW haqida» paneli — rejimga qarab (tungi: shokolad, kunduzgi: krem) // banner radial gradienti
  onImage: string; // rasm ustidagi matn (doim och)
  shade: string; // rasm ustidagi qoraytirish
};

// AKBW rang tizimi (2026-12-14, brend topşirig'i): faqat iliq jigarrang va krem; sof #000 / #fff yöq.
// Tungi ↔ kunduzgi — bitta palitra teskari: fon markazi #4a2d19 ↔ #fbf4ec, çetlari #0b0806 ↔ #e3d0bb,
// matn/logo #f8ecdc ↔ #2b1a0f, ikkinçi matn #ece6df 70–85% ↔ #4a3020, çiziq/urğu #c9ad96 ↔ #8c6a4f.
// Fon tekis emas: `glow` — markazdan çetga radial gradient (Screen va ildiz ekranlar).
// Urğu rangi faqat ingiçka çiziq va mayda bezakda. Holat ranglari (çegirma, tasdiq) — iliq tuslarga moslangan.
export const DARK: Palette = {
  scheme: 'dark',
  bg: '#0B0806', // çet rangi (pastki panel, oyna foni gradient bilan qöşiladi)
  s1: 'rgba(248,236,220,0.05)',
  s2: 'rgba(248,236,220,0.08)',
  s3: 'rgba(248,236,220,0.12)',
  text: '#F8ECDC',
  mute: 'rgba(236,230,223,0.82)',
  mute2: 'rgba(236,230,223,0.66)',
  line: 'rgba(201,173,150,0.22)',
  line2: 'rgba(201,173,150,0.42)',
  ivory: '#F8ECDC',
  onIvory: '#2B1A0F',
  bronze: '#C9AD96',
  star: '#C9AD96',
  ok: '#C4B07A',
  sale: '#D49478',
  info: '#C9AD96',
  glow: 'radial-gradient(130% 85% at 50% 38%, #4A2D19 0%, #26170D 48%, #0B0806 100%)',
  glass: 'rgba(18,12,8,0.84)',
  heroBg: 'radial-gradient(70% 70% at 70% 30%, #6A4428, #4A2D19 38%, #0B0806)',
  panelBg: 'radial-gradient(70% 70% at 70% 30%, #6A4428, #4A2D19 38%, #0B0806)',
  onImage: '#F8ECDC',
  shade: 'rgba(11,8,6,0.75)',
};

export const LIGHT: Palette = {
  scheme: 'light',
  bg: '#E3D0BB',
  s1: 'rgba(251,244,236,0.62)',
  s2: 'rgba(140,106,79,0.08)',
  s3: 'rgba(140,106,79,0.14)',
  text: '#2B1A0F',
  mute: '#4A3020',
  mute2: 'rgba(74,48,32,0.72)',
  line: 'rgba(140,106,79,0.24)',
  line2: 'rgba(140,106,79,0.45)',
  ivory: '#2B1A0F',
  onIvory: '#FBF4EC',
  bronze: '#8C6A4F',
  star: '#8C6A4F',
  ok: '#6B6230',
  sale: '#A0523A',
  info: '#8C6A4F',
  glow: 'radial-gradient(130% 85% at 50% 38%, #FBF4EC 0%, #F1E4D5 50%, #E3D0BB 100%)',
  glass: 'rgba(251,244,236,0.86)',
  heroBg: 'radial-gradient(70% 70% at 70% 30%, #6A4428, #4A2D19 38%, #0B0806)',
  panelBg: 'radial-gradient(75% 70% at 50% 30%, #FBF4EC, #F1E4D5 45%, #E3D0BB)',
  onImage: '#F8ECDC',
  shade: 'rgba(43,26,15,0.70)',
};

export const F = {
  display: 'Kenao', // logo
  serif: 'DidotBold', // sarlavhalar
  label: 'Futura', // KATTA HARFLI yorliqlar va tugmalar
} as const;

/**
 * «AKBW Mobile UI Design System» (AKBW/Xujjat/AKBW_Mobile_UI_Design_System_AI_Topshiriq.docx) tokenlari.
 * Hamma ekran shu qiymatlardan foydalanadi; yangi joyda raqam yozmasdan DS / T dan oling.
 */
export const DS = {
  // tipografiya (pt)
  display: 32, h1: 28, h2: 24, h3: 20, bodyLg: 17, body: 16, small: 14, caption: 12, micro: 11, button: 12,
  // spacing (8-pt grid)
  s1: 4, s2: 8, s3: 12, s4: 16, s5: 20, s6: 24, s8: 32, s10: 40,
  // komponent o'lchamlari
  btnPrimary: 52, btn: 48, btnCompact: 40, input: 48, row: 64, rowIcon: 36, touch: 44, tabIcon: 22,
  // radius
  rSm: 8, rMd: 12, rLg: 16, rPill: 999,
} as const;

/** Kichik ko'rinadigan bosiladigan element uchun — bosish hududi kamida 44×44 */
export const hit = (visible: number) => {
  const d = Math.max(0, Math.ceil((DS.touch - visible) / 2));
  return { top: d, bottom: d, left: d, right: d };
};

/** Saytdagi .lbl — Futura, harf oralig'i 0.2em, katta harf. Hujjat bo'yicha eng kichigi 11 pt (faqat o'lcham). */
export const label = (size = 11) => {
  const fs = Math.max(size, DS.micro);
  return { fontFamily: F.label, fontSize: fs, letterSpacing: fs * 0.2, textTransform: 'uppercase' as const };
};

/** Tugma yozuvi — uslub avvalgidek (Futura, KATTA HARF), faqat o'lcham: 12 pt */
export const btnText = (_size?: number) => label(12);
/** Ixcham tugma / chip yozuvi — uslub avvalgidek, o'lcham 11 pt */
export const chipText = (_size?: number) => label(11);

export type ThemeMode = 'system' | 'dark' | 'light';

export const useThemeMode = create<{ mode: ThemeMode; setMode: (m: ThemeMode) => void }>()(
  persist((set) => ({ mode: 'system', setMode: (mode) => set({ mode }) }), {
    name: 'akbw.theme',
    storage: createJSONStorage(() => AsyncStorage),
  }),
);

/** Joriy palitra: foydalanuvchi tanlovi yoki telefon rejimi. */
export function useColors(): Palette {
  const system = useColorScheme();
  const mode = useThemeMode((s) => s.mode);
  const scheme = mode === 'system' ? (system === 'light' ? 'light' : 'dark') : mode;
  return scheme === 'light' ? LIGHT : DARK;
}

/** Palitraga bog'liq uslublar: const s = useStyles(mk) */
export function useStyles<T>(factory: (c: Palette) => T): T {
  const c = useColors();
  return useMemo(() => factory(c), [c, factory]);
}

/**
 * Tab sahifasi pastidan suzuvchi menyugacha qo'shimcha joy (simulyatorda o'lchangan:
 * shu qiymatda tugma bilan menyu orasida ~12 pt qoladi).
 */
export function useTabBarSpace(): number {
  const insets = useSafeAreaInsets();
  return insets.bottom + (Platform.OS === 'ios' ? 12 : 30);
}
