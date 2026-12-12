'use client';

import { useEffect, useState } from 'react';
import { ArrowRight, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@/shared/config/i18n/navigation';
import { FadeUp } from '@/shared/ui/animations';
import { cn } from '@/shared/lib/utils';
import { useUserStore } from '@/shared/store/user.store';
import { getProductsRequest } from '@/shared/config/api/product/product.request';
import type {
  IProduct,
  IProductFilters,
} from '@/shared/config/api/product/product.model';
import { memberAudience } from '@/shared/lib/audience';
import { memberAgeGroup, memberParams } from '@/shared/lib/family';
import { useMembers } from '@/features/family/lib/hooks';
import { avatarBg, memberShort, type Member } from '@/features/family/lib/view';
import { ProductRow } from './ProductRow';

/**
 * Mahsulotlar: a'zoning jinsi + yosh guruhi + byudjet. Byudjet bo'yicha hech narsa topilmasa —
 * byudjetsiz qayta so'raladi (bo'sh qator ko'rsatilmaydi).
 */
function useMemberProducts(m: Member | null, budget: string[]) {
  const base: IProductFilters | null = m
    ? { ...memberParams(m), limit: 8 }
    : null;
  const tier = budget.length ? budget.join(',') : undefined;
  const q1 = useQuery({
    queryKey: ['products', 'for', base, tier],
    queryFn: () => getProductsRequest({ ...base!, price_tier: tier }),
    enabled: !!base,
    staleTime: 60_000,
  });
  const empty = !!tier && q1.isSuccess && !(q1.data?.data ?? []).length;
  const q2 = useQuery({
    queryKey: ['products', 'for', base],
    queryFn: () => getProductsRequest(base!),
    enabled: !!base && empty,
    staleTime: 60_000,
  });
  const items: IProduct[] = (empty ? q2.data?.data : q1.data?.data) ?? [];
  return { items, loading: q1.isLoading || (empty && q2.isLoading) };
}

/** Katalog havolasi: a'zo filtri (o'lchamlar katalogda qo'yiladi) */
function memberHref(m: Member) {
  const a = memberAudience(m.gender, memberAgeGroup(m));
  const sp = new URLSearchParams({ m: m.key });
  if (a.who) sp.set('who', a.who);
  if (a.age) sp.set('age', a.age);
  if (a.sex) sp.set('sex', a.sex);
  return `/filters?${sp}`;
}

function Head({
  kicker,
  title,
  href,
  label,
}: {
  kicker: string;
  title: string;
  href?: string;
  label?: string;
}) {
  return (
    <FadeUp>
      <div className="flex items-end justify-between gap-4 mb-4 md:mb-6">
        <div>
          <span className="lbl text-ivory/50 block mb-1.5 md:mb-2.5">{kicker}</span>
          <h2 className="serif text-[24px] md:text-[clamp(28px,3.2vw,44px)] leading-[1.05] text-ivory">
            {title}
          </h2>
        </div>
        {href && (
          <Link href={href} className="pill pill-ghost pill-sm">
            {label} <ArrowRight size={14} />
          </Link>
        )}
      </div>
    </FadeUp>
  );
}

/** «Oilangizni qo'shing» kartasi — mehmon va oilasi bo'sh mijoz uchun */
function FamilyCta() {
  const t = useTranslations('Family');
  return (
    <section className="pt-8 md:pt-20">
      <Link
        href="/profile"
        className="flex items-center gap-3 md:gap-4 rounded-[22px] md:rounded-[26px] border border-line bg-surface p-4 md:p-7 hover:border-line-2 transition-colors"
      >
        <span className="flex -space-x-2.5 md:-space-x-3 shrink-0">
          {[0, 2, 3].map((i) => (
            <span
              key={i}
              style={{ backgroundImage: avatarBg(i) }}
              className="size-8 md:size-12 rounded-full border-2 border-[var(--c-surface)]"
            />
          ))}
        </span>
        <span className="flex-1 min-w-0 flex flex-col gap-1">
          <span className="serif text-[20px] md:text-[26px] leading-tight text-ivory">
            {t('cta_title')}
          </span>
          <span className="text-[14px] text-ivory/55">
            {t('cta_text')}
          </span>
        </span>
        <span className="pill pill-ivory pill-sm shrink-0">
          <Plus size={14} /> {t('cta_btn')}
        </span>
      </Link>
    </section>
  );
}

/** Bosh sahifa mijozga moslashadi: «Siz uchun» va «Oilangiz uchun» */
export default function PersonalBlocks() {
  const t = useTranslations('Family');
  const token = useUserStore((s) => s.token);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const { self, others, budget, userName, loading } = useMembers();
  const [pick, setPick] = useState<string | null>(null);
  const cur = others.find((m) => m.key === pick) ?? others[0] ?? null;

  const mine = useMemberProducts(token ? self : null, budget);
  const fam = useMemberProducts(token ? cur : null, budget);

  if (!mounted) return null;
  if (!token) return <FamilyCta />;
  if (loading) return null;

  return (
    <>
      {self && (mine.loading || mine.items.length > 0) && (
        <section className="pt-8 md:pt-20">
          <Head
            kicker={t('hello', { name: userName })}
            title={t('for_you')}
            href={memberHref(self)}
            label={t('see_all')}
          />
          <ProductRow items={mine.items} loading={mine.loading} />
        </section>
      )}

      {others.length > 0 ? (
        <section className="pt-8 md:pt-20">
          <Head
            kicker={t('family_kicker')}
            title={t('family_title')}
            href={cur ? memberHref(cur) : undefined}
            label={t('see_all')}
          />
          <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 md:mx-0 md:px-0 mb-4 md:mb-6">
            {others.map((m, i) => {
              const on = cur?.key === m.key;
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setPick(m.key)}
                  className={cn(
                    'shrink-0 flex items-center gap-2.5 h-12 pl-1.5 pr-4 rounded-full border transition-colors cursor-pointer',
                    on
                      ? 'bg-ivory text-night border-ivory'
                      : 'border-line-2 text-ivory hover:bg-ivory/[0.06]',
                  )}
                >
                  <span
                    style={{ backgroundImage: avatarBg(i + 1) }}
                    className="size-9 rounded-full grid place-items-center serif text-[15px] text-[#1b1714]"
                  >
                    {(m.name[0] ?? '?').toUpperCase()}
                  </span>
                  <span className="flex flex-col items-start leading-tight">
                    <span className="text-[14px] font-medium">{m.name}</span>
                    <span
                      className={cn(
                        'text-[11px]',
                        on ? 'text-night/55' : 'text-ivory/45',
                      )}
                    >
                      {memberShort(m, t)}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          {fam.loading || fam.items.length > 0 ? (
            <ProductRow items={fam.items} loading={fam.loading} />
          ) : null}
        </section>
      ) : (
        <FamilyCta />
      )}
    </>
  );
}
