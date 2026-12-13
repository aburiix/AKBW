'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@/shared/config/i18n/navigation';
import { haptic, isTelegram } from '@/shared/lib/telegram';

/** Shuncha px dan köp tortib qöyib yuborilsa — yangilanadi */
const PULL = 70;
/** Yangilanayotganda oçiq turadigan böş joy (logo + yozuv) */
const GAP = 44;
const MIN_MS = 900;
const DONE_MS = 900;

/**
 * Telegram Mini App: pastga tortib yangilaş — ilovadagidek.
 * Sahifa tepasida böş joy oçiladi, unda «Yangilanmoqda»; tepadagi AKBW logosi (navbar) harflari oltin to'lqin bölib yonadi;
 * tugagaç «✓ Yangilandi» va joy silliq yopiladi. Ma'lumotlar qayta so'raladi (sahifa qayta yuklanmaydi).
 * Oddiy brauzerda hech narsa qilmaydi (u yerda brauzerning öz yangilaşi bor).
 */
export default function PullRefresh() {
  const t = useTranslations('HomePage');
  const qc = useQueryClient();
  const router = useRouter();
  const [on, setOn] = useState(false);
  const [pull, setPull] = useState(0);
  const [phase, setPhase] = useState<'idle' | 'loading' | 'done'>('idle');
  const start = useRef<number | null>(null);
  const busy = useRef(false);
  const pullRef = useRef(0);

  useEffect(() => {
    setOn(isTelegram());
  }, []);

  useEffect(() => {
    if (!on) return;
    const refresh = async () => {
      busy.current = true;
      setPhase('loading');
      haptic('light');
      window.dispatchEvent(new Event('akbw:refresh'));
      router.refresh();
      await Promise.all([
        qc.invalidateQueries().catch(() => {}),
        new Promise((r) => setTimeout(r, MIN_MS)),
      ]);
      setPhase('done');
      haptic('success');
      await new Promise((r) => setTimeout(r, DONE_MS));
      setPhase('idle');
      setPull(0);
      busy.current = false;
    };
    const blocked = () =>
      busy.current ||
      window.scrollY > 0 ||
      document.body.style.overflow === 'hidden'; // oçiq oyna (modal, savat paneli) bo'lsa — tortilmaydi
    const down = (e: TouchEvent) => {
      start.current = blocked() ? null : e.touches[0]!.clientY;
    };
    const move = (e: TouchEvent) => {
      if (start.current === null) return;
      const dy = e.touches[0]!.clientY - start.current;
      if (dy <= 0 || window.scrollY > 0) {
        if (pullRef.current) setPull((pullRef.current = 0));
        return;
      }
      const p = Math.min(dy * 0.5, 120);
      if (pullRef.current < PULL !== p < PULL && p >= PULL) haptic('select');
      setPull((pullRef.current = p));
    };
    const up = () => {
      if (start.current === null) return;
      start.current = null;
      const p = pullRef.current;
      pullRef.current = 0;
      if (p >= PULL) {
        setPull(GAP);
        void refresh();
      } else setPull(0);
    };
    document.addEventListener('touchstart', down, { passive: true });
    document.addEventListener('touchmove', move, { passive: true });
    document.addEventListener('touchend', up);
    document.addEventListener('touchcancel', up);
    return () => {
      document.removeEventListener('touchstart', down);
      document.removeEventListener('touchmove', move);
      document.removeEventListener('touchend', up);
      document.removeEventListener('touchcancel', up);
    };
  }, [on, qc, router]);

  // holat — <html data-pull>: tepadagi logo (navbar) şunga qarab oltin rangda yonadi / to'lqin bölib yuradi
  const ready = pull >= PULL;
  const mode = phase !== 'idle' ? phase : ready ? 'ready' : '';
  useEffect(() => {
    if (!on) return;
    const el = document.documentElement;
    if (mode) el.dataset.pull = mode;
    else delete el.dataset.pull;
  }, [on, mode]);

  if (!on) return null;
  const dragging = phase === 'idle' && pull > 0;
  return (
    <div
      aria-hidden={phase === 'idle'}
      className="overflow-hidden flex items-center justify-center"
      style={{
        height: pull,
        transition: dragging ? 'none' : 'height 280ms cubic-bezier(.2,.8,.2,1)',
      }}
    >
      {/* logo — tepadagi bitta (navbar), bu yerda faqat kiçik yozuv */}
      <span
        className={`lbl text-[10px] tracking-[0.24em] transition-opacity ${phase === 'done' ? 'text-mute' : 'text-[#C9A46A]'}`}
        style={{
          opacity: phase === 'idle' ? Math.min(1, pull / PULL) * 0.6 : 1,
        }}
      >
        {phase === 'done' ? `✓ ${t('refreshed')}` : t('refreshing')}
      </span>
    </div>
  );
}
