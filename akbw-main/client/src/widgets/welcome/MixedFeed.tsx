'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { getProductsRequest } from '@/shared/config/api/product/product.request';
import type { IProduct } from '@/shared/config/api/product/product.model';
import { memberAgeGroup } from '@/shared/lib/family';
import { useMembers } from '@/features/family/lib/hooks';
import type { Member } from '@/features/family/lib/view';
import Product from '../product';
import { isTelegram } from '@/shared/lib/telegram';

/** Katalogdan bir sahifada nechta mahsulot olinadi (bir yuklashda 2 sahifa — ilovadagidek) */
const PAGE = 10;
/**
 * Saytda pastda footer (AKBW haqida, qoidalar…) bor — lenta cheksiz bo'lsa unga yetib bo'lmaydi.
 * Shuning uçun avval ROWS qator körinadi, «Yana ko'rsatish» bosilsa — yana ROWS qator.
 * Ilovada va Telegram Mini App'da (u yerda footer yo'q) — cheksiz: pastga yetganda o'zi qo'şiladi.
 * Qator: telefonda 2 ta, kompyuterda 4 ta mahsulot.
 */
const ROWS = 4;

/** Fisher–Yates aralashtirish (yangi massiv) */
function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/**
 * Mahsulot mijozga qançalik mos (ilova bilan bir xil): oila a'zolaridan eng mosiga qarab.
 * Jins mos kelmasa — shu a'zo uçun 0; yosh guruhi mos — +2 (belgilanmagan — +0,5); byudjet mos — +1.
 */
function matchScore(p: IProduct, members: Member[], budget: string[]): number {
  let best = 0;
  for (const m of members) {
    if (p.gender && p.gender !== 'UNISEX' && p.gender !== m.gender) continue;
    const ages = p.age_groups ?? [];
    const sc =
      1 + (ages.length ? (ages.includes(memberAgeGroup(m)) ? 2 : 0) : 0.5);
    if (sc > best) best = sc;
  }
  if (best && budget.length && p.price_tier && budget.includes(p.price_tier))
    best += 1;
  return best;
}

/** Bosh sahifa pastidagi «Barça mahsulotlar»: aralash, mijozga mosroqlari oldinda, 2 ustun (kompyuterda 4) */
export default function MixedFeed() {
  const t = useTranslations('HomePage');
  const locale = useLocale();
  const { all: members, budget } = useMembers();
  const profileKey =
    members.map((m) => `${m.gender}${memberAgeGroup(m)}`).join(',') +
    '|' +
    budget.join(',');

  const [feed, setFeed] = useState<IProduct[]>([]);
  const [more, setMore] = useState(true);
  const [loading, setLoading] = useState(false);
  // nechta qator körsatilgan va bir qatorda nechta mahsulot (ekran kengligiga qarab)
  const [rows, setRows] = useState(ROWS);
  const [cols, setCols] = useState(2);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const upd = () => setCols(mq.matches ? 4 : 2);
    upd();
    mq.addEventListener('change', upd);
    return () => mq.removeEventListener('change', upd);
  }, []);
  // Telegram ichida — ilovadagidek cheksiz lenta
  const [endless, setEndless] = useState(false);
  useEffect(() => {
    setEndless(isTelegram());
  }, []);
  const order = useRef<number[]>([]);
  const idx = useRef(0);
  const cache = useRef(new Map<number, IProduct[]>());
  const busy = useRef(false);
  const req = useRef(0);
  const profile = useRef({ members, budget });
  useEffect(() => {
    profile.current = { members, budget };
  }, [members, budget]);

  const load = useCallback(
    async (reset: boolean) => {
      if (busy.current && !reset) return;
      const id = ++req.current;
      busy.current = true;
      setLoading(true);
      try {
        if (reset) {
          const first = await getProductsRequest({ page: 1, limit: PAGE });
          if (id !== req.current) return;
          const n = Math.max(1, first.meta?.totalPages ?? 1);
          order.current = shuffle(Array.from({ length: n }, (_, i) => i + 1));
          cache.current = new Map([[1, first.data ?? []]]);
          idx.current = 0;
          setRows(ROWS);
        }
        const pages = order.current.slice(idx.current, idx.current + 2);
        const lists = await Promise.all(
          pages.map(
            (p) =>
              cache.current.get(p) ??
              getProductsRequest({ page: p, limit: PAGE }).then(
                (r) => r.data ?? [],
              ),
          ),
        );
        if (id !== req.current) return;
        idx.current += pages.length;
        const { members: ms, budget: bd } = profile.current;
        const batch = shuffle(lists.flat())
          .map((p) => ({ p, sc: ms.length ? matchScore(p, ms, bd) : 0 }))
          .sort((a, b) => b.sc - a.sc)
          .map((x) => x.p);
        setFeed((prev) => {
          const base = reset ? [] : prev;
          const seen = new Set(base.map((x) => x.id));
          return [
            ...base,
            ...batch.filter((x) => !seen.has(x.id) && !!seen.add(x.id)),
          ];
        });
        setMore(idx.current < order.current.length);
      } catch {
        // tarmoq xatosi — keyingi urinişda qayta so'raladi
      } finally {
        if (id === req.current) {
          busy.current = false;
          setLoading(false);
        }
      }
    },
    // til yoki mijoz profili özgarsa — lenta qaytadan tuziladi
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale, profileKey],
  );

  useEffect(() => {
    load(true);
  }, [load]);
  // Telegram'da pastga tortib yangilanganda — lenta qaytadan aralaştiriladi
  useEffect(() => {
    const on = () => load(true);
    window.addEventListener('akbw:refresh', on);
    return () => window.removeEventListener('akbw:refresh', on);
  }, [load]);

  // körsatiladigan qatorlarga mahsulot yetmasa — keyingi qismni yuklaymiz
  const need = rows * cols;
  useEffect(() => {
    if (feed.length && feed.length < need && more && !loading) load(false);
  }, [feed.length, need, more, loading, load]);
  const visible = feed.slice(0, need);
  const hasMore = feed.length > need || more;

  // cheksiz rejim: ro'yxat oxiriga yaqinlaşganda yana ROWS qator
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!endless || !el || !hasMore) return;
    const io = new IntersectionObserver(
      (e) => {
        if (e.some((x) => x.isIntersecting)) setRows((r) => r + ROWS);
      },
      { rootMargin: '800px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [endless, hasMore, visible.length]);

  if (!feed.length) return null;

  return (
    <section className="pt-8 md:pt-24">
      <div className="mb-4 md:mb-8">
        <span className="lbl text-mute">{t('feed_kicker')}</span>
        <h2 className="serif text-[28px] md:text-[clamp(32px,3.4vw,48px)] leading-[1.05] text-ivory mt-1.5">
          {t('feed_title')}
        </h2>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-x-2.5 md:gap-x-3.5 gap-y-5 md:gap-y-7">
        {visible.map((p) => (
          <Product key={p.id} product={p} />
        ))}
      </div>
      <div ref={sentinel} className="flex justify-center pt-6 md:pt-10">
        {hasMore && endless ? (
          <span className="w-6 h-6 rounded-full border-2 border-line border-t-ivory animate-spin" />
        ) : hasMore ? (
          <button
            onClick={() => setRows((r) => r + ROWS)}
            disabled={loading && feed.length < need}
            className="pill pill-ghost min-w-[200px] disabled:opacity-50"
          >
            {loading && feed.length < need ? '…' : t('feed_more')}
          </button>
        ) : (
          <span className="lbl text-mute">{t('feed_end')}</span>
        )}
      </div>
    </section>
  );
}
