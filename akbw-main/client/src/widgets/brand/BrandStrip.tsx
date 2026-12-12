'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/shared/config/i18n/navigation';
import { FadeUp } from '@/shared/ui/animations';
import { useBrands } from '@/features/brands/lib/hooks';
import BrandLogo from './BrandLogo';

/** Bosh sahifa: «Brendlar» qatori (telefonda gorizontal aylanadi) */
export default function BrandStrip() {
  const t = useTranslations('Brands');
  const { data, isLoading } = useBrands({ sort: 'popular' });
  const brands = (data?.data ?? []).slice(0, 12);

  if (!isLoading && brands.length === 0) return null;

  return (
    <section className="pt-8 md:pt-24">
      <FadeUp>
        <div className="flex items-end justify-between gap-4 mb-5 md:mb-6">
          <div>
            <span className="lbl text-ivory/50 block mb-1.5 md:mb-2.5">
              {t('kicker')}
            </span>
            <h2 className="serif text-[24px] md:text-[clamp(28px,3.2vw,44px)] leading-[1.05] text-ivory">
              {t('title')}
            </h2>
          </div>
          <Link href="/brands" className="pill pill-ghost pill-sm">
            {t('all')}
          </Link>
        </div>
      </FadeUp>
      <div className="flex gap-4 md:gap-6 overflow-x-auto no-scrollbar snap-x -mx-4 px-4 md:mx-0 md:px-0 pb-1">
        {isLoading
          ? [1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="shrink-0 w-[76px] md:w-[108px] flex flex-col items-center gap-2"
              >
                <div className="size-[68px] md:size-[96px] rounded-full bg-surface-2 animate-pulse" />
                <div className="h-3 w-14 rounded bg-surface-2 animate-pulse" />
              </div>
            ))
          : brands.map((b) => (
              <Link
                key={b.id}
                href={`/brands/${b.slug}`}
                className="group shrink-0 w-[76px] md:w-[108px] flex flex-col items-center text-center snap-start"
              >
                <span className="transition-transform duration-300 group-hover:scale-105">
                  <BrandLogo
                    name={b.name}
                    logo={b.logo}
                    size={68}
                    className="md:hidden"
                  />
                  <BrandLogo
                    name={b.name}
                    logo={b.logo}
                    size={96}
                    className="hidden md:inline-block"
                  />
                </span>
                <span className="mt-2 text-[12px] md:text-[13px] font-semibold text-ivory line-clamp-1 w-full">
                  {b.name}
                </span>
                <span className="hidden md:block text-[11px] text-ivory/40">
                  {t('products', { count: b.products })}
                </span>
              </Link>
            ))}
      </div>
    </section>
  );
}
