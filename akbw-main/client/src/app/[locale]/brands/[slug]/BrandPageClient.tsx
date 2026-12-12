'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { ArrowLeft, BadgeCheck, Star } from 'lucide-react';
import { Link } from '@/shared/config/i18n/navigation';
import { cn } from '@/shared/lib/utils';
import { useBrand } from '@/features/brands/lib/hooks';
import { getProductsRequest } from '@/shared/config/api/product/product.request';
import type { IBrandDetails } from '@/shared/config/api/brand/brand.model';
import BrandLogo from '@/widgets/brand/BrandLogo';
import ProductCard from '@/widgets/product';

type Sort = 'newest' | 'cheap' | 'expensive';
const SORT_PARAMS: Record<Sort, { sortBy: string; sortOrder: 'asc' | 'desc' }> =
  {
    newest: { sortBy: 'createdAt', sortOrder: 'desc' },
    cheap: { sortBy: 'price', sortOrder: 'asc' },
    expensive: { sortBy: 'price', sortOrder: 'desc' },
  };
const LIMIT = 12;

/** /brands/[slug] — brend haqida va uning sotuvdagi mahsulotlari */
export default function BrandPageClient({
  slug,
  initialBrand,
}: {
  slug: string;
  initialBrand?: IBrandDetails;
}) {
  const t = useTranslations('Brands');
  const { data: brand, isLoading, isError } = useBrand(slug, initialBrand);
  const [category, setCategory] = useState<number | null>(null);
  const [sort, setSort] = useState<Sort>('newest');

  const products = useInfiniteQuery({
    queryKey: ['brand-products', brand?.id, category, sort],
    enabled: !!brand?.id,
    initialPageParam: 1,
    placeholderData: keepPreviousData,
    queryFn: ({ pageParam }) =>
      getProductsRequest({
        brand_id: brand!.id,
        ...(category ? { category_id: String(category) } : {}),
        ...SORT_PARAMS[sort],
        page: pageParam,
        limit: LIMIT,
      }),
    getNextPageParam: (last) =>
      last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
  });
  const items = products.data?.pages.flatMap((p) => p.data) ?? [];

  if (isLoading && !brand) {
    return (
      <div className="wrap pt-6 md:pt-10 pb-24">
        <div className="h-[260px] rounded-[28px] bg-surface-2 animate-pulse" />
      </div>
    );
  }

  if (isError || !brand) {
    return (
      <div className="wrap py-24 text-center">
        <p className="text-ivory/60">{t('not_found')}</p>
        <Link
          href="/brands"
          className="pill pill-ghost pill-sm mt-6 inline-flex"
        >
          {t('back_to_brands')}
        </Link>
      </div>
    );
  }

  const since = new Date(brand.since).getFullYear();

  return (
    <div className="wrap pt-4 md:pt-10 pb-28 md:pb-24">
      <Link
        href="/brands"
        className="inline-flex items-center gap-1.5 text-[13px] text-ivory/50 hover:text-ivory mb-4"
      >
        <ArrowLeft size={15} /> {t('back_to_brands')}
      </Link>

      {/* Hero */}
      <section
        className="relative overflow-hidden rounded-[24px] md:rounded-[32px] border border-line px-5 py-7 md:px-12 md:py-12"
        style={{
          background:
            'radial-gradient(120% 140% at 15% 0%, #6e4a2e 0%, #24180f 45%, #120d09 100%)',
        }}
      >
        <div className="flex flex-col md:flex-row md:items-center gap-5 md:gap-8">
          <BrandLogo name={brand.name} logo={brand.logo} size={88} />
          <div className="flex-1 min-w-0">
            <span className="inline-flex items-center gap-1.5 lbl !text-[11px] md:!text-[10px] text-star">
              <BadgeCheck size={14} /> {t('partner')}
            </span>
            <h1 className="serif text-[28px] md:text-[clamp(30px,4vw,54px)] leading-[1.05] text-ivory mt-1.5">
              {brand.name}
            </h1>
            {brand.description && (
              <p className="text-ivory/65 mt-2 max-w-2xl text-[14px] md:text-[15px] whitespace-pre-line">
                {brand.description}
              </p>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2 md:gap-3 md:w-[380px]">
            <Stat value={String(brand.products)} label={t('stat_products')} />
            <Stat
              value={
                brand.rating != null ? (
                  <span className="inline-flex items-center gap-1">
                    <Star size={15} className="text-star fill-star" />
                    {brand.rating}
                  </span>
                ) : (
                  '—'
                )
              }
              label={
                brand.rating != null
                  ? t('reviews', { count: brand.reviews })
                  : t('no_rating')
              }
            />
            <Stat value={String(since)} label={t('stat_since')} />
          </div>
        </div>
      </section>

      {/* Kategoriya + saralash */}
      <div className="mt-6 md:mt-8 flex flex-col md:flex-row md:items-center gap-3 md:justify-between">
        <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 md:mx-0 md:px-0">
          <Chip active={category === null} onClick={() => setCategory(null)}>
            {t('all')} · {brand.products}
          </Chip>
          {brand.categories.map((c) => (
            <Chip
              key={c.id}
              active={category === c.id}
              onClick={() => setCategory(c.id)}
            >
              {c.name} · {c.count}
            </Chip>
          ))}
        </div>
        <label className="flex items-center gap-2 text-[13px] text-ivory/50 shrink-0">
          {t('sort_label')}
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
            className="h-10 rounded-full bg-surface border border-line px-4 text-ivory outline-none cursor-pointer"
          >
            <option value="newest">{t('sort_newest')}</option>
            <option value="cheap">{t('sort_cheap')}</option>
            <option value="expensive">{t('sort_expensive')}</option>
          </select>
        </label>
      </div>

      {/* Mahsulotlar */}
      <div
        className={cn(
          'mt-5 transition-opacity',
          products.isPlaceholderData && 'opacity-60',
        )}
      >
        {products.isLoading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-5">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="aspect-[3/4] rounded-[20px] bg-surface-2 animate-pulse"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <p className="py-20 text-center text-ivory/45">{t('no_products')}</p>
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-5">
              {items.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
            {products.hasNextPage && (
              <div className="flex justify-center mt-8">
                <button
                  type="button"
                  onClick={() => products.fetchNextPage()}
                  disabled={products.isFetchingNextPage}
                  className="pill pill-ghost cursor-pointer disabled:opacity-50"
                >
                  {t('more')}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Stat({ value, label }: { value: React.ReactNode; label: string }) {
  return (
    <div className="rounded-[16px] bg-black/25 border border-white/10 px-3 py-3 text-center">
      <div className="serif text-[18px] md:text-[24px] text-ivory">{value}</div>
      <div className="text-[11px] text-ivory/50 mt-0.5 line-clamp-1">
        {label}
      </div>
    </div>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'h-10 px-4 rounded-full text-[13px] border whitespace-nowrap transition-colors cursor-pointer shrink-0',
        active
          ? 'bg-ivory text-night border-ivory'
          : 'border-line text-ivory/65 hover:text-ivory',
      )}
    >
      {children}
    </button>
  );
}
