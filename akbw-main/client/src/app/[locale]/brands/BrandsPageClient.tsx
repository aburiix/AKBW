'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { ChevronRight, Search, Star } from 'lucide-react';
import { Link } from '@/shared/config/i18n/navigation';
import { cn } from '@/shared/lib/utils';
import { useBrands } from '@/features/brands/lib/hooks';
import BrandLogo from '@/widgets/brand/BrandLogo';
import type { BrandSort } from '@/shared/config/api/brand/brand.model';

const SORTS: BrandSort[] = ['popular', 'new', 'az'];

/** /brands — barcha brendlar: qidiruv, saralash; telefonda ro'yxat, kompyuterda kartalar */
export default function BrandsPageClient() {
  const t = useTranslations('Brands');
  const [input, setInput] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<BrandSort>('popular');

  // yozish to'xtagach qidiradi
  useEffect(() => {
    const id = setTimeout(() => setQ(input.trim()), 300);
    return () => clearTimeout(id);
  }, [input]);

  const { data, isLoading, isFetching } = useBrands({
    q: q || undefined,
    sort,
  });
  const brands = data?.data ?? [];

  return (
    <div className="wrap pt-6 md:pt-12 pb-28 md:pb-24">
      <span className="lbl text-ivory/50 block mb-2.5">{t('kicker')}</span>
      <h1 className="serif text-[28px] md:text-[clamp(32px,4vw,56px)] leading-[1.05] text-ivory">
        {t('title')}
      </h1>
      <p className="text-ivory/55 mt-2 max-w-xl">{t('subtitle')}</p>

      <div className="mt-6 flex flex-col md:flex-row md:items-center gap-3 md:justify-between">
        <label className="relative md:w-96">
          <Search
            size={17}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-ivory/40"
          />
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t('search')}
            className="w-full h-12 rounded-full bg-surface border border-line pl-11 pr-4 text-[15px] text-ivory placeholder:text-ivory/35 outline-none focus:border-line-2"
          />
        </label>
        <div className="flex gap-2">
          {SORTS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSort(s)}
              className={cn(
                'h-10 px-4 rounded-full lbl !text-[11px] md:!text-[10px] border transition-colors cursor-pointer',
                sort === s
                  ? 'bg-ivory text-night border-ivory'
                  : 'border-line text-ivory/60 hover:text-ivory',
              )}
            >
              {t(`sort_${s}`)}
            </button>
          ))}
        </div>
      </div>

      <div
        className={cn(
          'mt-6 md:mt-8 transition-opacity',
          isFetching && !isLoading && 'opacity-60',
        )}
      >
        {isLoading ? (
          <div className="grid gap-3 md:grid-cols-3 md:gap-4">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="h-[76px] md:h-[270px] rounded-[20px] bg-surface-2 animate-pulse"
              />
            ))}
          </div>
        ) : brands.length === 0 ? (
          <p className="py-20 text-center text-ivory/45">{t('empty')}</p>
        ) : (
          <div className="grid gap-2.5 md:grid-cols-3 md:gap-4">
            {brands.map((b) => (
              <Link
                key={b.id}
                href={`/brands/${b.slug}`}
                className="group rounded-[20px] md:rounded-[24px] border border-line bg-surface overflow-hidden hover:border-line-2 transition-colors"
              >
                {/* kompyuter: muqova — brendning so'nggi mahsulotlari */}
                <div className="hidden md:grid grid-cols-3 gap-0.5 h-[130px] bg-surface-2">
                  {[0, 1, 2].map((i) =>
                    b.covers[i] ? (
                      <div key={i} className="relative overflow-hidden">
                        <Image
                          src={b.covers[i]}
                          alt=""
                          fill
                          sizes="150px"
                          className="object-cover transition-transform duration-700 group-hover:scale-105"
                        />
                      </div>
                    ) : (
                      <div key={i} className="bg-surface-3" />
                    ),
                  )}
                </div>
                <div className="flex md:block items-center gap-3 p-3 md:px-5 md:pb-5 md:pt-0">
                  <BrandLogo
                    name={b.name}
                    logo={b.logo}
                    size={52}
                    className="md:hidden"
                  />
                  <BrandLogo
                    name={b.name}
                    logo={b.logo}
                    size={64}
                    className="hidden md:inline-block -mt-8 ring-4 ring-[var(--c-surface)]"
                  />
                  <div className="flex-1 min-w-0">
                    <h2 className="serif text-[17px] md:text-[21px] text-ivory md:mt-2 line-clamp-1">
                      {b.name}
                    </h2>
                    {b.description && (
                      <p className="hidden md:block text-[13px] text-ivory/55 mt-1 line-clamp-2 min-h-[38px]">
                        {b.description}
                      </p>
                    )}
                    <div className="flex items-center gap-3 mt-0.5 md:mt-3 text-[12px] text-ivory/45">
                      <span>{t('products', { count: b.products })}</span>
                      {b.rating != null && (
                        <span className="inline-flex items-center gap-1">
                          <Star size={12} className="text-star fill-star" />
                          {b.rating}
                        </span>
                      )}
                    </div>
                  </div>
                  <ChevronRight size={18} className="md:hidden text-ivory/30" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
