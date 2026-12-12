'use client';

import { colorToCss } from '@/shared/lib/colorToCss';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useRouter } from '@/shared/config/i18n/navigation';
import { Input } from '@/shared/ui/input';
import React, { useEffect, useMemo } from 'react';

import { useColors, useSizes, useProductPages } from '../lib/hooks';
import { useCategories } from '@/widgets/navbar/lib/hooks';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/lib/utils';
import Product from '@/widgets/product';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/shared/ui/sheet';
import {
  IProductFilters,
  IProduct,
  IColor,
} from '@/shared/config/api/product/product.model';
import { Category } from '@/features/product/lib/api';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { useTranslations } from 'next-intl';
import { useMembers } from '@/features/family/lib/hooks';
import { avatarBg, type Member } from '@/features/family/lib/view';
import { memberAgeGroup, memberSizeIds } from '@/shared/lib/family';
import {
  KID_AGES,
  SEXES,
  TIERS,
  WHO,
  audienceCount,
  audienceParams,
  heightAge,
  memberAudience,
  readAudience,
  sizeGroup,
  sortSizes,
  type Audience,
} from '@/shared/lib/audience';

function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = React.useState<T>(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
}

const PAGE_SIZE = 24;
/** URL'da saqlanadigan filtrlar (ulashish, ortga tugmasi) */
type UrlKey = 'q' | 'category' | 'who' | 'age' | 'sex' | 'tier' | 'm';

export default function FilterPage() {
  const searchParams = useSearchParams();
  const categoryParam =
    searchParams.get('category') || searchParams.get('category_id');
  const searchParam = searchParams.get('q');
  const audience = readAudience(searchParams);
  const router = useRouter();

  /** URL'ni yangilaydi: berilgan kalitlar o'zgaradi, qolganlari saqlanadi */
  const setParams = (patch: Partial<Record<UrlKey, string | null>>) => {
    const sp = new URLSearchParams(searchParams.toString());
    if ('category' in patch) sp.delete('category_id');
    for (const [k, v] of Object.entries(patch)) {
      if (v) sp.set(k, v);
      else sp.delete(k);
    }
    // qo'lda «kim uchun» o'zgarsa — tanlangan oila a'zosi bekor
    if (!('m' in patch) && ('who' in patch || 'age' in patch || 'sex' in patch))
      sp.delete('m');
    // «Bolalar»dan boshqa tanlansa yosh/jins o'chadi
    if (sp.get('who') !== 'kids') {
      sp.delete('age');
      sp.delete('sex');
    }
    const qs = sp.toString();
    router.replace(qs ? `/filters?${qs}` : '/filters', { scroll: false });
  };
  const setAudience = (patch: Partial<Audience>) => setParams(patch);

  // Telefon: ilovadagidek sahifaning o'zida qidiruv (350 ms kutib URL'ga yoziladi)
  const [q, setQ] = React.useState(searchParam ?? '');
  useEffect(() => {
    const id = setTimeout(() => {
      const v = q.trim();
      if (v === (searchParam ?? '')) return;
      setParams({ q: v || null });
    }, 350);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);
  const [isAll, setIsAll] = React.useState<boolean>(false);
  const selectedCategory = categoryParam;
  const setSelectedCategory = (id: string | number | null) =>
    setParams({ category: id === null ? null : String(id) });

  // narx: bo'sh — chegarasiz
  const [minPrice, setMinPrice] = React.useState<string>('');
  const [maxPrice, setMaxPrice] = React.useState<string>('');
  const debouncedMinPrice = useDebounce(minPrice, 500);
  const debouncedMaxPrice = useDebounce(maxPrice, 500);
  const [selectedColor, setSelectedColor] = React.useState<number | null>(null);
  const [selectedSizes, setSelectedSizes] = React.useState<number[]>([]);

  const [filterOpen, setFilterOpen] = React.useState(false);
  const [sortBy, setSortBy] = React.useState<string>('createdAt');
  const [sortOrder, setSortOrder] = React.useState<'asc' | 'desc'>('desc');

  // Ro'yxatlar navbar keshidan sahifa «gidratsiya»sidan oldin to'lib qolishi mumkin —
  // server HTML'i bilan farq qilmasligi uchun faqat yuklangandan keyin chiziladi
  const [hydrated, setHydrated] = React.useState(false);
  useEffect(() => setHydrated(true), []);
  const categoriesQuery = useCategories();
  const categoriesError = categoriesQuery.error;
  const categories = hydrated ? categoriesQuery.data : undefined;
  const colorsQuery = useColors();
  const colors = hydrated ? colorsQuery.data : undefined;
  const sizesQuery = useSizes();
  const sizes = hydrated ? sizesQuery.data : undefined;

  const t = useTranslations('FilterPage');
  const ta = useTranslations('Audience');

  // «Oilam»: a'zo tanlansa — kim uchun + yosh + jins + uning o'lchamlari (URL: m=self | id)
  const { all: members } = useMembers();
  const memberKey = searchParams.get('m');
  const activeMember = members.find((m) => m.key === memberKey) ?? null;
  const pickMember = (m: Member) => {
    if (memberKey === m.key) {
      setSelectedSizes([]);
      setParams({ who: null, m: null });
      return;
    }
    setSelectedSizes(memberSizeIds(m, sizes ?? []));
    setParams({ ...memberAudience(m.gender, memberAgeGroup(m)), m: m.key });
  };
  // havola orqali kelganda (bosh sahifadan ?m=…) o'lchamlar bir marta qo'yiladi
  const sizesApplied = React.useRef(false);
  useEffect(() => {
    if (sizesApplied.current || !activeMember || !sizes?.length) return;
    sizesApplied.current = true;
    setSelectedSizes(memberSizeIds(activeMember, sizes));
  }, [activeMember, sizes]);

  const appliedFilters = useMemo<Omit<IProductFilters, 'page'>>(
    () => ({
      category_id: selectedCategory || undefined,
      q: searchParam || undefined,
      color_id: selectedColor ? String(selectedColor) : undefined,
      size_id: selectedSizes.length > 0 ? selectedSizes.join(',') : undefined,
      min_price: Number(debouncedMinPrice) || undefined,
      max_price: Number(debouncedMaxPrice) || undefined,
      sortBy,
      sortOrder,
      limit: PAGE_SIZE,
      ...audienceParams(audience),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      selectedCategory,
      searchParam,
      selectedColor,
      selectedSizes,
      debouncedMinPrice,
      debouncedMaxPrice,
      sortBy,
      sortOrder,
      audience.who,
      audience.age,
      audience.sex,
      audience.tier,
    ],
  );

  const {
    data: pages,
    isLoading: productsLoading,
    error: productsError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useProductPages(appliedFilters);
  const products: IProduct[] = pages?.pages.flatMap((p) => p.data) ?? [];
  const total = pages?.pages[0]?.meta?.total ?? products.length;

  // Kategoriya / mahsulot yuklanmasa — xabar umumiy ushlagichda (QueryProvider), haqiqiy sabab bilan
  void categoriesError;
  void productsError;

  const toggleSize = (size: number) => {
    setSelectedSizes((prev) =>
      prev.includes(size) ? prev.filter((s) => s !== size) : [...prev, size],
    );
  };

  const parents: any[] = (categories ?? []).filter((c: any) => !c.parentId);
  const activeParent = parents.find(
    (p: any) =>
      Number(selectedCategory) === p.id ||
      p.children?.some((ch: any) => Number(selectedCategory) === ch.id),
  );
  const categoryName = categories?.find(
    (item: Category) => item.id === Number(selectedCategory),
  )?.name;

  // «Qizlar uçun, 7–12 yoş»
  const whoName = audience.who
    ? audience.sex
      ? ta(audience.sex === 'girl' ? 'g_FEMALE_kid' : 'g_MALE_kid')
      : ta(audience.who)
    : null;
  const audienceTitle = whoName
    ? ta('title_for', { who: whoName }) +
      (audience.age ? `, ${ta(`age_${audience.age}`)}` : '')
    : null;
  const title = searchParam
    ? t('searchResult', { query: searchParam })
    : categoryName || audienceTitle || t('allProducts');

  const priceActive = !!(Number(minPrice) || Number(maxPrice));
  const activeCount =
    (selectedColor ? 1 : 0) +
    selectedSizes.length +
    (priceActive ? 1 : 0) +
    audienceCount(audience);
  const sortLabel =
    sortBy === 'price'
      ? sortOrder === 'asc'
        ? t('sortCheapest')
        : t('sortMostExpensive')
      : t('sortNewest');

  const clearAll = () => {
    setSelectedColor(null);
    setSelectedSizes([]);
    setMinPrice('');
    setMaxPrice('');
    setParams({ who: null, tier: null, m: null });
  };

  const chip = (active: boolean) =>
    cn(
      'shrink-0 h-10 px-4 rounded-full border lbl !tracking-[0.14em] transition-all cursor-pointer whitespace-nowrap',
      active
        ? 'bg-ivory text-night border-ivory'
        : 'border-line-2 text-ivory/70 hover:text-ivory hover:bg-ivory/[0.06]',
    );
  const smallChip = (active: boolean) =>
    cn(
      'shrink-0 h-9 md:h-8 px-3.5 rounded-full border text-[13px] md:text-[12.5px] transition-colors cursor-pointer whitespace-nowrap',
      active
        ? 'bg-ivory text-night border-ivory'
        : 'border-line-2 text-ivory/60 hover:text-ivory',
    );

  // O'lchamlar: bolalarga bo'y (sm), kattalarga harfli/raqamli
  const kidsMode = audience.who === 'kids' || audience.who === 'baby';
  const adultMode = audience.who === 'women' || audience.who === 'men';
  const sortedSizes = sortSizes(sizes ?? []);
  const sizeGroups = [
    {
      key: 'letter',
      label: t('sizes'),
      items: sortedSizes.filter((s) =>
        ['letter', 'other'].includes(sizeGroup(s.name)),
      ),
    },
    {
      key: 'number',
      label: null,
      items: sortedSizes.filter((s) => sizeGroup(s.name) === 'number'),
    },
    {
      key: 'height',
      label: ta('size_height'),
      items: sortedSizes.filter((s) => sizeGroup(s.name) === 'height'),
    },
  ].filter(
    (g) =>
      g.items.length > 0 &&
      !(kidsMode && g.key === 'letter') &&
      !(adultMode && g.key === 'height'),
  );
  const ageText = (name: string) => {
    const a = heightAge(name);
    if (!a) return null;
    return ta(a.unit === 'm' ? 'months' : 'years', { range: a.range });
  };

  // Tanlangan filtrlar — ✕ bilan olib tashlanadi
  const activeChips: { key: string; label: string; onRemove: () => void }[] =
    [];
  if (audience.who)
    activeChips.push({
      key: 'who',
      label: ta(audience.who),
      onRemove: () => setAudience({ who: null }),
    });
  if (audience.age)
    activeChips.push({
      key: 'age',
      label: ta(`age_${audience.age}`),
      onRemove: () => setAudience({ age: null }),
    });
  if (audience.sex)
    activeChips.push({
      key: 'sex',
      label: ta(audience.sex),
      onRemove: () => setAudience({ sex: null }),
    });
  if (audience.tier)
    activeChips.push({
      key: 'tier',
      label: ta(`tier_${audience.tier}`),
      onRemove: () => setAudience({ tier: null }),
    });
  for (const id of selectedSizes) {
    const s = sizes?.find((x) => x.id === id);
    if (s)
      activeChips.push({
        key: `size${id}`,
        label: s.name,
        onRemove: () => toggleSize(id),
      });
  }
  if (selectedColor) {
    const c = colors?.find((x: IColor) => x.id === selectedColor);
    if (c)
      activeChips.push({
        key: 'color',
        label: c.name,
        onRemove: () => setSelectedColor(null),
      });
  }
  if (priceActive)
    activeChips.push({
      key: 'price',
      label: `${Number(minPrice) ? Number(minPrice).toLocaleString() : '0'} — ${Number(maxPrice) ? Number(maxPrice).toLocaleString() : '∞'}`,
      onRemove: () => {
        setMinPrice('');
        setMaxPrice('');
      },
    });

  /** «Kim uçun»: Hammasi / Ayollar / Erkaklar / Bolalar / Çaqaloqlar */
  const whoChips = (withAll: boolean) => (
    <>
      {members.map((m, i) => (
        <button
          type="button"
          key={`m-${m.key}`}
          className={cn(
            chip(memberKey === m.key),
            'flex items-center gap-2 !pl-1.5 !normal-case !tracking-normal text-[13px]',
          )}
          onClick={() => pickMember(m)}
        >
          <span
            style={{ backgroundImage: avatarBg(i) }}
            className="size-7 rounded-full grid place-items-center serif text-[13px] text-[#1b1714]"
          >
            {(m.name[0] ?? '?').toUpperCase()}
          </span>
          {m.name}
        </button>
      ))}
      {members.length > 0 && (
        <span className="shrink-0 w-px self-stretch my-2 bg-line-2" />
      )}
      {withAll && (
        <button
          type="button"
          className={chip(!audience.who && !memberKey)}
          onClick={() => setAudience({ who: null })}
        >
          {ta('all')}
        </button>
      )}
      {WHO.map((w) => (
        <button
          type="button"
          key={w}
          className={chip(audience.who === w)}
          onClick={() =>
            setAudience({ who: audience.who === w && !withAll ? null : w })
          }
        >
          {ta(w)}
        </button>
      ))}
    </>
  );

  /** «Bolalar» tanlanganda: yosh + qiz/o'g'il */
  const kidsPanel = audience.who === 'kids' && (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <span className="lbl !text-[11px] md:!text-[9.5px] text-ivory/40">{ta('age')}</span>
        <div className="flex flex-wrap gap-2">
          {KID_AGES.map((a) => (
            <button
              type="button"
              key={a}
              className={smallChip(audience.age === a)}
              onClick={() =>
                setAudience({ age: audience.age === a ? null : a })
              }
            >
              {ta(`age_${a}`)}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <span className="lbl !text-[11px] md:!text-[9.5px] text-ivory/40">{ta('sex')}</span>
        <div className="flex flex-wrap gap-2">
          {SEXES.map((s) => (
            <button
              type="button"
              key={s}
              className={smallChip(audience.sex === s)}
              onClick={() =>
                setAudience({ sex: audience.sex === s ? null : s })
              }
            >
              {ta(s)}
            </button>
          ))}
          <button
            type="button"
            className={smallChip(!audience.sex)}
            onClick={() => setAudience({ sex: null })}
          >
            {ta('any')}
          </button>
        </div>
      </div>
    </div>
  );

  /** Narx toifasi — 3 tugmali almashtirgich; tanlanmasa hammasi */
  const tierSwitch = (big: boolean) => (
    <div className={cn('grid grid-cols-3', big ? 'gap-2' : 'gap-1.5')}>
      {TIERS.map((tier) => {
        const on = audience.tier === tier;
        return (
          <button
            type="button"
            key={tier}
            onClick={() => setAudience({ tier: on ? null : tier })}
            className={cn(
              'rounded-2xl border transition-all cursor-pointer flex flex-col items-center justify-center',
              big ? 'h-[66px] gap-1' : 'h-10',
              on
                ? 'bg-ivory text-night border-ivory'
                : tier === 'premium'
                  ? 'border-star/40 text-star hover:bg-star/[0.06]'
                  : 'border-line-2 text-ivory/75 hover:text-ivory hover:bg-ivory/[0.05]',
            )}
          >
            <span className={cn(big ? 'serif text-[16px]' : 'text-[12.5px]')}>
              {ta(`tier_${tier}`)}
            </span>
            {big && (
              <span
                className={cn(
                  'text-[11px] md:text-[10.5px]',
                  on ? 'text-night/60' : 'text-ivory/40',
                )}
              >
                {ta(`tier_${tier}_sub`)}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  // Filtr paneli: kompyuterda yon panel, telefonda pastdan chiqadigan oyna
  const sorts = [
    ['createdAt', 'desc', t('sortNewest')],
    ['price', 'asc', t('sortCheapest')],
    ['price', 'desc', t('sortMostExpensive')],
  ] as const;
  const panel = (
    <div className="flex flex-col">
      <section className="pb-7">
        <h3 className="lbl text-ivory/45 mb-4">{ta('who')}</h3>
        <div className="flex flex-wrap gap-2">{whoChips(false)}</div>
        {kidsPanel && <div className="mt-4">{kidsPanel}</div>}
      </section>

      <section className="py-7 border-t border-line">
        <h3 className="lbl text-ivory/45 mb-4">{ta('tier')}</h3>
        {tierSwitch(true)}
        <p className="mt-3 text-[11.5px] leading-snug text-ivory/40">
          {ta('tier_hint')}
        </p>
      </section>

      <section className="lg:hidden py-7 border-t border-line">
        <h3 className="lbl text-ivory/45 mb-4">{t('sort')}</h3>
        <div className="flex flex-wrap gap-2">
          {sorts.map(([by, order, label]) => (
            <button
              type="button"
              key={label}
              onClick={() => {
                setSortBy(by);
                setSortOrder(order);
              }}
              className={chip(sortBy === by && sortOrder === order)}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      {sizeGroups.length > 0 && (
        <section className="py-7 border-t border-line">
          {sizeGroups.map((g, gi) => (
            <div key={g.key} className={cn(gi > 0 && 'mt-4')}>
              {(g.label || gi === 0) && (
                <h3 className="lbl text-ivory/45 mb-4">
                  {g.label ?? t('sizes')}
                </h3>
              )}
              <div className="flex flex-wrap gap-2">
                {g.items.map((size) => {
                  const on = selectedSizes.includes(size.id);
                  const age = g.key === 'height' ? ageText(size.name) : null;
                  return (
                    <button
                      type="button"
                      key={size.id}
                      onClick={() => toggleSize(size.id)}
                      className={cn(
                        'min-w-12 px-3.5 rounded-xl border transition-all cursor-pointer flex flex-col items-center justify-center',
                        age ? 'h-12' : 'h-10',
                        on
                          ? 'bg-ivory text-night border-ivory'
                          : 'border-line-2 text-ivory/70 hover:border-ivory/50 hover:text-ivory',
                      )}
                    >
                      <span className="text-[13px] leading-tight">
                        {age ? parseInt(size.name, 10) : size.name}
                      </span>
                      {age && (
                        <span
                          className={cn(
                            'text-[11px] md:text-[9.5px] leading-tight',
                            on ? 'text-night/55' : 'text-ivory/40',
                          )}
                        >
                          {age}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </section>
      )}

      <section className="py-7 border-t border-line">
        <h3 className="lbl text-ivory/45 mb-4">{t('filters')}</h3>
        <div id="categories" className="space-y-1">
          {parents.map((item: any, index: number) => {
            const isActive = Number(selectedCategory) === item.id;
            const hasActiveChild =
              item.children?.some(
                (child: any) => Number(selectedCategory) === child.id,
              ) || false;
            const isExpanded = isActive || hasActiveChild;
            if (!(isAll || index < 5 || isActive || hasActiveChild))
              return null;
            return (
              <div key={item.id ?? index}>
                <button
                  type="button"
                  onClick={() => setSelectedCategory(isActive ? null : item.id)}
                  className={cn(
                    'w-full flex items-center justify-between h-11 px-4 rounded-2xl cursor-pointer transition-all text-left',
                    isActive
                      ? 'bg-ivory text-night'
                      : 'text-ivory/75 hover:bg-ivory/[0.06] hover:text-ivory',
                  )}
                >
                  <span className="text-[14px]">{item.name}</span>
                  {item.children?.length > 0 && (
                    <ChevronDown
                      size={16}
                      className={cn(
                        'transition-transform duration-300 opacity-60',
                        isExpanded && 'rotate-180',
                      )}
                    />
                  )}
                </button>
                {item.children?.length > 0 && isExpanded && (
                  <div className="ml-4 mt-1 mb-2 border-l border-line-2 pl-3 space-y-0.5">
                    {item.children.map((child: any, cIdx: number) => {
                      const isChildActive =
                        Number(selectedCategory) === child.id;
                      return (
                        <button
                          type="button"
                          key={child.id ?? cIdx}
                          onClick={() =>
                            setSelectedCategory(isChildActive ? null : child.id)
                          }
                          className={cn(
                            'w-full text-left h-9 px-3 rounded-xl text-[13px] transition-colors cursor-pointer',
                            isChildActive
                              ? 'bg-ivory/[0.12] text-ivory'
                              : 'text-ivory/55 hover:text-ivory hover:bg-ivory/[0.05]',
                          )}
                        >
                          {child.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
          {parents.length > 5 && (
            <button
              type="button"
              onClick={() => setIsAll(!isAll)}
              className="mt-2 w-full h-10 flex items-center justify-center gap-2 rounded-2xl border border-dashed border-line-2 text-ivory/50 hover:text-ivory hover:bg-ivory/[0.04] transition-colors cursor-pointer"
            >
              {isAll ? <ArrowUp size={16} /> : <ArrowDown size={16} />}
            </button>
          )}
        </div>
      </section>

      <section className="py-7 border-t border-line">
        <h3 className="lbl text-ivory/45 mb-4">{t('price')}</h3>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-[11px] text-ivory/40">{t('min')}</span>
            <Input
              type="number"
              inputMode="numeric"
              placeholder="0"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value.replace(/\D/g, ''))}
              className="h-11 tabular-nums"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[11px] text-ivory/40">{t('max')}</span>
            <Input
              type="number"
              inputMode="numeric"
              placeholder="∞"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value.replace(/\D/g, ''))}
              className="h-11 tabular-nums"
            />
          </label>
        </div>
      </section>

      <section className="pt-7 border-t border-line">
        <h3 className="lbl text-ivory/45 mb-4">{t('colors')}</h3>
        <div className="flex flex-wrap gap-2.5">
          {colors?.map((color: IColor, i: number) => {
            const on = selectedColor === color.id;
            return (
              <button
                type="button"
                key={color.id ?? i}
                title={color.name}
                aria-label={color.name}
                onClick={() => setSelectedColor(on ? null : color.id)}
                className={cn(
                  'size-10 rounded-full grid place-items-center cursor-pointer transition-all ring-offset-[3px] ring-offset-surface',
                  on ? 'ring-2 ring-ivory' : 'hover:ring-1 hover:ring-ivory/40',
                )}
              >
                <span
                  style={{ background: colorToCss(color.name) }}
                  className="size-8 rounded-full border border-line-2 grid place-items-center"
                >
                  {on && (
                    <Check
                      size={14}
                      className="text-ivory mix-blend-difference"
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );

  return (
    <div className="wrap min-h-screen pt-4 md:pt-10 pb-16">
      {/* Sarlavha */}
      {/* Telefon: ilovadagi sarlavha + qidiruv */}
      <div className="md:hidden flex flex-col gap-1.5 mb-3">
        <span className="lbl text-ivory/45">{t('kicker', { n: total })}</span>
        <h1 className="serif text-[28px] md:text-[36px] leading-none text-ivory">
          {searchParam ? title : t('catalog')}
        </h1>
      </div>
      <div className="md:hidden flex gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          type="search"
          enterKeyHint="search"
          placeholder={t('searchPlaceholder')}
          className="flex-1 min-w-0 h-12 rounded-full bg-surface border border-line-2 px-4 text-[16px] text-ivory placeholder:text-ivory/35 outline-none focus:border-ivory/40"
        />
        <button
          type="button"
          onClick={() => setFilterOpen(true)}
          className={cn(
            'h-12 px-4 rounded-full border lbl whitespace-nowrap',
            activeCount > 0
              ? 'bg-ivory border-ivory text-night'
              : 'border-line-2 text-ivory',
          )}
        >
          {activeCount > 0 ? `${t('filter')} · ${activeCount}` : t('filter')}
        </button>
      </div>

      <div className="hidden md:flex flex-col gap-3">
        <p className="lbl text-ivory/40">{t('breadcrumbs')}</p>
        <div className="flex items-end justify-between gap-4 flex-wrap">
          <h1 className="serif text-[28px] md:text-[56px] leading-[1] text-ivory">
            {title}
          </h1>
          {!productsLoading && (
            <span className="lbl text-ivory/45 pb-2">
              {t('kicker', { n: total })}
            </span>
          )}
        </div>
      </div>

      {/* «Kim uçun» qatori (kompyuterda yon panelda) */}
      <div className="lg:hidden mt-3 md:mt-6 -mx-4 px-4 md:mx-0 md:px-0 flex gap-2 overflow-x-auto no-scrollbar">
        {whoChips(true)}
      </div>
      {kidsPanel && (
        <div className="lg:hidden mt-2.5 rounded-[20px] border border-line bg-surface p-4">
          {kidsPanel}
        </div>
      )}
      <div className="lg:hidden mt-2.5">{tierSwitch(false)}</div>

      {activeParent?.children?.length > 0 && (
        <div className="mt-2.5 -mx-4 px-4 md:mx-0 md:px-0 flex gap-2 overflow-x-auto no-scrollbar">
          {activeParent.children.map((ch: any) => (
            <button
              type="button"
              key={ch.id}
              onClick={() =>
                setSelectedCategory(
                  Number(selectedCategory) === ch.id ? activeParent.id : ch.id,
                )
              }
              className={cn(
                'shrink-0 h-9 md:h-8 px-3.5 rounded-full text-[13px] md:text-[12.5px] transition-colors cursor-pointer',
                Number(selectedCategory) === ch.id
                  ? 'bg-ivory/[0.14] text-ivory'
                  : 'text-ivory/50 hover:text-ivory',
              )}
            >
              {ch.name}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-col lg:flex-row items-start gap-8 xl:gap-12 mt-4 md:mt-8">
        <aside
          id="sidebar"
          className="hidden lg:block w-[290px] shrink-0 sticky top-28 rounded-[26px] border border-line bg-surface p-6 max-h-[calc(100vh-140px)] overflow-y-auto no-scrollbar"
        >
          {panel}
        </aside>

        <main id="main-content" className="flex-1 w-full min-w-0">
          {/* Asboblar paneli: telefonda filtr tugmasi + saralash */}
          <div className="hidden md:flex mb-5 items-center justify-between gap-3">
            <Sheet open={filterOpen} onOpenChange={setFilterOpen}>
              <SheetTrigger asChild>
                <button
                  type="button"
                  className="lg:hidden pill pill-ghost pill-sm gap-2"
                >
                  <SlidersHorizontal size={15} />
                  {t('filters')}
                  {activeCount > 0 && (
                    <span className="grid place-items-center size-5 rounded-full bg-ivory text-night text-[10px] tracking-normal">
                      {activeCount}
                    </span>
                  )}
                </button>
              </SheetTrigger>
              <SheetContent
                side="bottom"
                className="!bg-surface border-t border-line-2 rounded-t-[28px] max-h-[86dvh] p-0 flex flex-col text-ivory"
              >
                <div className="mx-auto mt-3 h-1 w-10 rounded-full bg-ivory/20" />
                <SheetHeader className="px-6 pt-3 pb-2 flex-row items-center justify-between space-y-0">
                  <SheetTitle className="serif text-[22px] md:text-[26px] text-ivory font-normal">
                    {t('filters')}
                  </SheetTitle>
                  {activeCount > 0 && (
                    <button
                      type="button"
                      onClick={clearAll}
                      className="lbl text-ivory/50 hover:text-ivory cursor-pointer"
                    >
                      {ta('clear')}
                    </button>
                  )}
                </SheetHeader>
                <div className="flex-1 overflow-y-auto px-6 pb-4">{panel}</div>
                <div className="p-4 border-t border-line pb-[calc(16px+env(safe-area-inset-bottom))]">
                  <SheetClose asChild>
                    <Button className="w-full">
                      {ta('show_n', { n: total })}
                    </Button>
                  </SheetClose>
                </div>
              </SheetContent>
            </Sheet>
            <span className="hidden lg:block lbl text-ivory/40">
              {t('filters')}
              {activeCount > 0 ? ` · ${activeCount}` : ''}
            </span>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="pill pill-ghost pill-sm gap-2 !tracking-[0.14em]"
                >
                  <span className="text-ivory/50">{t('sort')}:</span>
                  {sortLabel}
                  <ChevronDown size={14} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="glass !bg-surface-2/90 rounded-2xl border-line-2 p-1.5 min-w-[200px] text-ivory"
              >
                {sorts.map(([by, order, label]) => (
                  <DropdownMenuItem
                    key={label}
                    onClick={() => {
                      setSortBy(by);
                      setSortOrder(order);
                    }}
                    className={cn(
                      'cursor-pointer h-10 px-3 rounded-xl text-[13px] flex items-center justify-between focus:bg-ivory/[0.08] focus:text-ivory',
                      sortBy === by && sortOrder === order && 'text-ivory',
                    )}
                  >
                    {label}
                    {sortBy === by && sortOrder === order && (
                      <Check size={14} />
                    )}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Tanlangan filtrlar */}
          {activeChips.length > 0 && (
            <div className="hidden md:flex flex-wrap items-center gap-2 mb-7">
              {activeChips.map((c) => (
                <button
                  type="button"
                  key={c.key}
                  onClick={c.onRemove}
                  className="h-8 pl-3.5 pr-2.5 rounded-full border border-line-2 bg-surface text-[12.5px] text-ivory/80 hover:text-ivory flex items-center gap-1.5 cursor-pointer"
                >
                  {c.label}
                  <X size={13} className="opacity-60" />
                </button>
              ))}
              <button
                type="button"
                onClick={clearAll}
                className="lbl text-ivory/45 hover:text-ivory ml-1 cursor-pointer"
              >
                {ta('clear')}
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 xl:grid-cols-3 gap-x-2.5 gap-y-6 md:gap-x-3.5 md:gap-y-8 mt-4 md:mt-0">
            {productsLoading ? (
              Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="animate-pulse">
                  <div className="aspect-[3/4] rounded-[22px] bg-ivory/[0.05]" />
                  <div className="mt-3 h-3 w-2/3 rounded bg-ivory/[0.06]" />
                  <div className="mt-2 h-3 w-1/3 rounded bg-ivory/[0.06]" />
                </div>
              ))
            ) : products.length === 0 ? (
              <div className="col-span-full py-24 flex flex-col items-center text-center gap-3 rounded-[26px] border border-dashed border-line-2">
                <span className="serif text-[24px] md:text-[28px] text-ivory">AKBW</span>
                <p className="text-ivory/50 text-sm max-w-[36ch]">
                  {t('noProducts')}
                </p>
                {activeCount > 0 && (
                  <button
                    type="button"
                    onClick={clearAll}
                    className="pill pill-ghost pill-sm mt-2"
                  >
                    {ta('clear')}
                  </button>
                )}
              </div>
            ) : (
              products.map((item: IProduct) => (
                <Product key={item.id} product={item} />
              ))
            )}
          </div>

          {hasNextPage && (
            <div className="flex justify-center mt-12">
              <Button
                variant="outline"
                disabled={isFetchingNextPage}
                onClick={() => fetchNextPage()}
              >
                {ta('load_more')}
              </Button>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
