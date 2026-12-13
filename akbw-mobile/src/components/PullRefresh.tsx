import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, RefreshControl, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { RefreshLogo } from '@/components/RefreshLogo';
import { useColors } from '@/lib/theme';

/** Shuncha pt dan köp pastga tortib qöyib yuborilsa — yangilanadi */
const PULL = 70;
/** Yangilanayotganda oçiq turadigan böş joy balandligi (logo + yozuv sig'adi) */
export const PULL_GAP = 78;
/** Juda tez tugasa ham animatsiya körinib ulgursin */
const MIN_MS = 900;
/** Tugagaç «✓ Yangilandi» şunça turadi, keyin böş joy yopiladi */
const DONE_MS = 900;

type Scrollable = { scrollToOffset?: (p: { offset: number; animated?: boolean }) => void; scrollTo?: (p: { y: number; animated?: boolean }) => void };

/**
 * Pastga tortib yangilaş — hamma sahifa uçun bir xil.
 * iOS: tizim RefreshControl'i native tabs ostida işga tuşmaydi — tortişni özimiz aniqlaymiz. Qöyib yuborilganda tepada
 * böş joy (PULL_GAP) oçiq qoladi, unda <PullIndicator> — AKBW logosi animatsiyasi; tugagaç joy silliq yopiladi.
 * Android: odatiy RefreshControl.
 * `scrollProps` ni ScrollView / FlatList ga yoyib bering (ref ham şunda), <PullIndicator> ni ro'yxatdan OLDIN qöying.
 */
export function usePullRefresh(fn: () => Promise<unknown> | unknown, listRef?: { current: unknown }) {
  const c = useColors();
  const [refreshing, setRefreshing] = useState(false);
  const [hold, setHold] = useState(false);
  // kontent pastga tortilgan (tepada böş joy bor) — faqat şunda logo körinadi
  const [pulled, setPulled] = useState(false);
  const pulledRef = useRef(false);
  const busy = useRef(false);
  const ref = useRef<Scrollable | null>(null);
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  }, [fn]);

  const onRefresh = useCallback(async (holdGap = false) => {
    if (busy.current) return;
    busy.current = true;
    if (holdGap) setHold(true);
    setRefreshing(true);
    try {
      await Promise.all([Promise.resolve(fnRef.current()).catch(() => {}), new Promise((r) => setTimeout(r, MIN_MS))]);
    } finally {
      setRefreshing(false);
      if (holdGap) {
        await new Promise((r) => setTimeout(r, DONE_MS));
        // böş joyni silliq yopamiz, keyin inset'ni olib taşlaymiz (sakramasin)
        const l = ref.current;
        if (l?.scrollToOffset) l.scrollToOffset({ offset: 0, animated: true });
        else l?.scrollTo?.({ y: 0, animated: true });
        await new Promise((r) => setTimeout(r, 320));
        setHold(false);
      }
      busy.current = false;
    }
  }, []);

  const setRef = (x: unknown) => {
    ref.current = x as Scrollable | null;
    if (listRef) listRef.current = x;
  };
  const scrollProps =
    Platform.OS === 'ios'
      ? {
          ref: setRef,
          onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
            const p = e.nativeEvent.contentOffset.y < -1;
            if (p !== pulledRef.current) {
              pulledRef.current = p;
              setPulled(p);
            }
          },
          scrollEventThrottle: 16,
          onScrollEndDrag: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
            if (e.nativeEvent.contentOffset.y < -PULL) onRefresh(true);
          },
          // iOS böş joyni şu inset bilan uşlab turadi (tizim RefreshControl'i kabi)
          contentInset: { top: hold ? PULL_GAP : 0 },
          alwaysBounceVertical: true,
        }
      : { ref: setRef, refreshControl: <RefreshControl refreshing={refreshing} onRefresh={() => onRefresh()} tintColor={c.text} /> };

  return { refreshing, hold, visible: pulled || hold, onRefresh, scrollProps };
}

/**
 * Tortilganda oçiladigan böş joydagi AKBW logosi. Ro'yxatdan OLDIN (uning ostida) turadi — kartalar uni yopadi,
 * faqat böş joy oçilganda körinadi. `top` — ro'yxat kontenti qayerdan boşlansa (masalan, safe area).
 */
export function PullIndicator({ pull, top = 0 }: { pull: { refreshing: boolean; visible: boolean }; top?: number }) {
  if (Platform.OS !== 'ios' || !pull.visible) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top, height: PULL_GAP, alignItems: 'center', justifyContent: 'center' }}>
      <RefreshLogo active={pull.refreshing} size={20} />
    </View>
  );
}
