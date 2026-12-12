'use client';

import { colorToCss } from '@/shared/lib/colorToCss';
import { useProduct, useProducts } from '@/features/products/lib/hooks';
import type { IProduct } from '@/shared/config/api/product/product.model';
import React, { Suspense, useMemo, useRef, useState } from 'react';
import { useCartStore } from '@/shared/store/cart.store';
import {
  Star,
  Minus,
  Plus,
  Check,
  ShoppingBag,
  MessageCircle,
  Sparkles,
  Heart,
} from 'lucide-react';
import { useWishlistStore } from '@/shared/store/wishlist.store';
import { Link } from '@/shared/config/i18n/navigation';
import ProductCard from '@/widgets/product';
import BrandLogo from '@/widgets/brand/BrandLogo';
import { cn } from '@/shared/lib/utils';
import { toast } from '@/shared/ui/toast';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import ReviewView from './ReviewView';
import Faq from './Faq';
import { heightAge, sortSizes } from '@/shared/lib/audience';
import { useMembers } from '@/features/family/lib/hooks';
import { fitSize, productFitsMember } from '@/shared/lib/family';

interface ProductProps {
  id: string;
  /** serverda olingan mahsulot (sahifa HTML'i bilan birga keladi) */
  initialProduct?: IProduct;
}

export default function Product({ id, initialProduct }: ProductProps) {
  const [selectedColor, setSelectedColor] = useState<number | null>(null);
  const [selectedSize, setSelectedSize] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<string>('reviews');
  const [activeImage, setActiveImage] = useState<number>(0);
  const [quantity, setQuantity] = useState<number>(1);

  const { data: relatedProducts } = useProducts({ limit: 4 });
  const { data: product, isLoading, error } = useProduct(id, initialProduct);
  const addItem = useCartStore((s) => s.addItem);
  const toggleWishlist = useWishlistStore((s) => s.toggleWishlist);
  const liked = useWishlistStore((s) =>
    s.items.some((i) => String(i.id) === String(id)),
  );

  const t = useTranslations('ProductPage');
  const tUi = useTranslations('Ui');
  const tChat = useTranslations('Assistant');
  const tBrands = useTranslations('Brands');
  const ta = useTranslations('Audience');
  const tf = useTranslations('Family');

  // «Oilam»: mahsulot kimga mos — o'shaning o'lchami avtomatik tanlanadi
  const { all: members } = useMembers();
  const fits = useMemo(
    () =>
      product
        ? members
            .filter((m) => productFitsMember(product, m))
            .map((m) => ({ m, fit: fitSize(product.sizes ?? [], m) }))
            .filter((x) => x.fit)
        : [],
    [members, product],
  );
  const [forKey, setForKey] = useState<string | null | undefined>(undefined);
  const forFit =
    forKey === null
      ? null
      : (fits.find((x) => x.m.key === forKey) ??
        (forKey === undefined ? fits[0] : null) ??
        null);

  const productImages = useMemo(() => {
    if (product?.product_images && product.product_images.length > 0) {
      return product.product_images;
    }
    return ['/assets/product.png'];
  }, [product?.product_images]);

  /** Qoldiq: shu ölçam/rangdan neçta bor (null — qoldiq kuzatilmaydi, cheklovsiz) */
  const availableFor = React.useCallback(
    (sizeId: number | null, colorId: number | null): number | null => {
      const rows = product?.stock;
      if (!rows?.length) return null;
      const hit = rows.filter(
        (r) =>
          (r.sizeId == null || sizeId == null || r.sizeId === sizeId) &&
          (r.colorId == null || colorId == null || r.colorId === colorId),
      );
      return hit.reduce((s, r) => s + r.available, 0);
    },
    [product?.stock],
  );

  const defaultsApplied = useRef(false);
  React.useEffect(() => {
    if (product && !defaultsApplied.current) {
      defaultsApplied.current = true;
      // birinchi bor (tugamagan) rang va ölçam tanlanadi
      const color =
        product.colors?.find((c) => availableFor(null, c.id) !== 0) ??
        product.colors?.[0];
      if (color) setSelectedColor(color.id);
      const size =
        product.sizes?.find(
          (s) => availableFor(s.id, color?.id ?? null) !== 0,
        ) ?? product.sizes?.[0];
      if (size) setSelectedSize(size.id);
    }
  }, [product, availableFor]);

  // tanlangan oila a'zosining o'lchami (tugagan bo'lsa — tegilmaydi)
  const forSizeId = forFit?.fit?.size.id;
  React.useEffect(() => {
    if (forSizeId && availableFor(forSizeId, selectedColor) !== 0)
      setSelectedSize(forSizeId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forSizeId]);

  // AI yordamchi o'lcham tavsiya qilsa ("Tanlash" tugmasi) — sahifadagi o'lchamni belgilaydi
  React.useEffect(() => {
    const onPick = (e: Event) => {
      const name = String((e as CustomEvent).detail?.size ?? '').toUpperCase();
      const hit = product?.sizes?.find((s) => s.name.toUpperCase() === name);
      if (hit) setSelectedSize(hit.id);
    };
    window.addEventListener('akbw:select-size', onPick);
    return () => window.removeEventListener('akbw:select-size', onPick);
  }, [product]);

  if (isLoading) {
    return (
      <div className="wrap pt-6 md:pt-10 pb-16 animate-pulse">
        <div className="h-3 w-48 rounded bg-ivory/[0.06] mb-8" />
        <div className="grid lg:grid-cols-[1.15fr_1fr] gap-8 xl:gap-14">
          <div className="aspect-[4/5] rounded-[28px] bg-ivory/[0.05]" />
          <div className="space-y-4 pt-4">
            <div className="h-3 w-24 rounded bg-ivory/[0.06]" />
            <div className="h-12 w-3/4 rounded-xl bg-ivory/[0.07]" />
            <div className="h-8 w-40 rounded-xl bg-ivory/[0.06]" />
            <div className="h-24 w-full rounded-2xl bg-ivory/[0.04]" />
            <div className="h-14 w-full rounded-full bg-ivory/[0.06]" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="wrap min-h-[70vh] grid place-items-center text-center">
        <div className="flex flex-col items-center gap-3">
          <span className="font-display text-[34px] md:text-[44px] text-ivory/15">AKBW</span>
          <h2 className="serif text-[26px] md:text-[32px] text-ivory">{tUi('pnf_title')}</h2>
          <p className="text-ivory/50">{tUi('pnf_text')}</p>
        </div>
      </div>
    );
  }

  const left = product ? availableFor(selectedSize, selectedColor) : null;
  const soldOut = left === 0 || product?.in_stock === false;

  const handleAddToCart = () => {
    if (!product) return;
    if (soldOut) {
      toast.error(t('outOfStock'));
      return;
    }
    if (left !== null && quantity > left) {
      toast.error(t('onlyLeft', { count: left }));
      return;
    }

    const colorName = product.colors?.find((c) => c.id === selectedColor)?.name;
    const sizeName = product.sizes?.find((s) => s.id === selectedSize)?.name;

    const forName =
      forFit && forFit.fit?.size.id === selectedSize && !forFit.m.is_self
        ? forFit.m.name
        : undefined;
    addItem(product, quantity, sizeName, colorName, forName);

    toast.success(t('add_to_cart_success', { name: product.name }), {
      description: `${quantity} dona, ${colorName ? `rang: ${colorName}, ` : ''}${sizeName ? `o'lcham: ${sizeName}` : ''}`,
    });
  };

  const colorName = product.colors?.find((c) => c.id === selectedColor)?.name;
  const sizeName = product.sizes?.find((s) => s.id === selectedSize)?.name;
  const oldPrice =
    product.discount > 0
      ? Math.round(product.price * (1 + product.discount / 100))
      : null;
  const categoryName = product.categories?.[0]?.name;

  // Kim uchun: bolalar kiyimida «Qizlar» / «O'g'il bolalar»
  const ages = product.age_groups ?? [];
  const kidsOnly = ages.length > 0 && !ages.includes('ADULT');
  const genderLabel = product.gender
    ? product.gender !== 'UNISEX' && kidsOnly
      ? ta(product.gender === 'FEMALE' ? 'g_FEMALE_kid' : 'g_MALE_kid')
      : ta(`g_${product.gender}`)
    : null;
  const ageLabel = ages.map((a) => ta(`a_${a}`)).join(' · ');
  const sizes = sortSizes(product.sizes ?? []);
  const sizeAge = (name: string) => {
    const a = heightAge(name);
    return a
      ? {
          cm: a.cm,
          text: ta(a.unit === 'm' ? 'months' : 'years', { range: a.range }),
        }
      : null;
  };
  const firstHeight = sizes.map((s) => sizeAge(s.name)).find(Boolean);

  return (
    <div className="min-h-screen">
      <div className="wrap pt-0 md:pt-8 pb-28 md:pb-10">
        {/* Yo'l */}
        <nav className="hidden md:flex items-center gap-2 lbl text-ivory/40 mb-8 overflow-hidden">
          <span className="shrink-0">{t('breadcrumbs.0')}</span>
          <span className="shrink-0">/</span>
          <span className="shrink-0">{t('breadcrumbs.1')}</span>
          <span className="shrink-0">/</span>
          <span className="text-ivory/75 truncate">{product.name}</span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-6 md:gap-10 xl:gap-16 items-start">
          {/* Telefon: ilovadagidek butun eniga suriladigan rasmlar + nuqtalar */}
          <div className="md:hidden relative -mx-4">
            <div
              className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar"
              onScroll={(e) => {
                const el = e.currentTarget;
                setActiveImage(Math.round(el.scrollLeft / el.clientWidth));
              }}
            >
              {productImages.map((img, idx) => (
                <div
                  key={idx}
                  className="relative shrink-0 w-full aspect-[3/4] snap-center bg-surface-2"
                >
                  <Image
                    src={img}
                    alt={product.name}
                    fill
                    sizes="100vw"
                    priority={idx === 0}
                    className="object-cover"
                  />
                </div>
              ))}
            </div>
            <button
              type="button"
              aria-label={tUi('tab_fav')}
              onClick={() => toggleWishlist(product)}
              className="absolute top-3 right-4 size-10 rounded-full bg-black/35 backdrop-blur grid place-items-center"
            >
              <Heart
                size={18}
                className={liked ? 'text-sale fill-sale' : 'text-[#EFE8DB]'}
              />
            </button>
            {productImages.length > 1 && (
              <div className="absolute bottom-3.5 inset-x-0 flex justify-center gap-1.5">
                {productImages.map((_, idx) => (
                  <span
                    key={idx}
                    className={cn(
                      'h-1.5 rounded-full transition-all',
                      idx === activeImage
                        ? 'w-[18px] bg-[#EFE8DB]'
                        : 'w-1.5 bg-[#EFE8DB]/40',
                    )}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Galereya (kompyuter) */}
          <div className="hidden md:flex flex-row gap-4 lg:sticky lg:top-28">
            {productImages.length > 1 && (
              <div className="flex md:flex-col gap-2.5 overflow-x-auto md:overflow-y-auto no-scrollbar md:w-[84px] md:max-h-[640px] shrink-0">
                {productImages.map((img, idx) => (
                  <button
                    type="button"
                    key={idx}
                    onClick={() => setActiveImage(idx)}
                    className={cn(
                      'relative shrink-0 w-[68px] md:w-full aspect-[3/4] rounded-2xl overflow-hidden border transition-all cursor-pointer',
                      activeImage === idx
                        ? 'border-ivory'
                        : 'border-line opacity-55 hover:opacity-100',
                    )}
                  >
                    <Image
                      src={img}
                      alt={`thumbnail-${idx}`}
                      fill
                      className="object-cover"
                      sizes="84px"
                    />
                  </button>
                ))}
              </div>
            )}
            <div className="relative flex-1 aspect-[4/5] rounded-[28px] overflow-hidden border border-line bg-surface-2">
              <Image
                key={activeImage}
                src={productImages[activeImage]}
                alt={product.name}
                fill
                sizes="(max-width: 1024px) 100vw, 55vw"
                className="object-cover animate-in fade-in duration-500"
                priority
              />
              {product.discount > 0 && (
                <span className="absolute top-4 left-4 rounded-full bg-sale text-night px-3 py-1.5 lbl !tracking-[0.12em]">
                  −{product.discount}%
                </span>
              )}
              {productImages.length > 1 && (
                <span className="absolute bottom-4 right-4 glass !bg-night/40 rounded-full px-3 py-1.5 lbl text-ivory tabular-nums">
                  {activeImage + 1} / {productImages.length}
                </span>
              )}
            </div>
          </div>

          {/* Ma'lumot */}
          <div className="flex flex-col">
            {categoryName && (
              <span className="lbl text-ivory/45 mb-3">
                <span className="md:hidden">AKBW · </span>
                {categoryName}
              </span>
            )}
            <h1 className="serif text-[28px] sm:text-[44px] xl:text-[54px] leading-[1.15] sm:leading-[1.02] text-ivory">
              {product.name}
            </h1>

            <div className="flex items-center gap-3 mt-2.5 md:mt-4">
              <div className="flex gap-0.5">
                {Array.from({ length: 5 }).map((_, idx) => (
                  <Star
                    key={idx}
                    size={15}
                    className={
                      product.rating != null && idx < product.rating
                        ? 'text-star'
                        : 'text-ivory/20'
                    }
                    fill="currentColor"
                  />
                ))}
              </div>
              <span className="text-[13px] text-ivory/55">
                {product.rating == null
                  ? t('rating.notRated')
                  : `${product.rating} / 5`}
              </span>
            </div>

            <div className="flex items-baseline gap-3 mt-4 md:mt-6">
              <span
                className={cn(
                  'text-[24px] sm:text-[32px] tabular-nums',
                  oldPrice ? 'text-sale' : 'text-ivory',
                )}
              >
                {product.price.toLocaleString()} söm
              </span>
              {oldPrice && (
                <span className="text-ivory/35 line-through tabular-nums">
                  {oldPrice.toLocaleString()}
                </span>
              )}
              {product.discount > 0 && (
                <span className="md:hidden text-sale text-[13px]">
                  −{product.discount}%
                </span>
              )}
            </div>

            {(genderLabel || ageLabel || product.price_tier === 'PREMIUM') && (
              <div className="flex flex-wrap gap-2 mt-4 md:mt-5">
                {genderLabel && (
                  <span className="h-8 px-3.5 rounded-full border border-line-2 bg-surface text-[12.5px] text-ivory/55 flex items-center gap-1.5">
                    {ta('for_label')}:
                    <span className="text-ivory">{genderLabel}</span>
                  </span>
                )}
                {ageLabel && (
                  <span className="h-8 px-3.5 rounded-full border border-line-2 bg-surface text-[12.5px] text-ivory/55 flex items-center gap-1.5">
                    {ta('age_label')}:
                    <span className="text-ivory">{ageLabel}</span>
                  </span>
                )}
                {product.price_tier === 'PREMIUM' && (
                  <span className="h-8 px-3.5 rounded-full border border-star/45 bg-star/[0.07] text-[12.5px] text-star flex items-center">
                    ✦ {ta('premium_tier')}
                  </span>
                )}
              </div>
            )}

            {product.brand && (
              <Link
                href={`/brands/${product.brand.slug}`}
                className="mt-4 md:mt-5 flex items-center gap-3 rounded-[18px] border border-line bg-surface px-3 py-2.5 md:px-3.5 md:py-3 hover:border-line-2 transition-colors max-w-xl"
              >
                <BrandLogo
                  name={product.brand.name}
                  logo={product.brand.logo}
                  size={44}
                />
                <span className="flex-1 min-w-0">
                  <span className="block lbl !text-[11px] md:!text-[9.5px] text-ivory/45">
                    {tBrands('brand_page')}
                  </span>
                  <span className="block text-[15px] text-ivory line-clamp-1">
                    {product.brand.name}
                  </span>
                  {/* Şaffoflik: mijoz kim sotayotganini köradi */}
                  <span
                    title={
                      product.brand.seller_type === 'PERSON'
                        ? tBrands('seller_person_hint')
                        : tBrands('seller_brand_hint')
                    }
                    className={cn(
                      'mt-1 inline-block text-[11px] md:text-[10px] font-semibold px-2 py-0.5 rounded-full',
                      product.brand.seller_type === 'PERSON'
                        ? 'bg-amber-500/15 text-amber-300'
                        : 'bg-emerald-500/15 text-emerald-300',
                    )}
                  >
                    {product.brand.seller_type === 'PERSON'
                      ? tBrands('seller_person')
                      : '✓ ' + tBrands('seller_brand')}
                  </span>
                </span>
                <span className="text-[12px] text-star whitespace-nowrap">
                  {tBrands('all_products')} →
                </span>
              </Link>
            )}

            {product.description && (
              <p className="hidden md:block mt-5 text-ivory/60 leading-relaxed text-[15px] max-w-xl">
                {product.description}
              </p>
            )}

            <div className="mt-5 md:mt-8 md:rounded-[26px] md:border md:border-line md:bg-surface md:p-6 flex flex-col gap-5 md:gap-7">
              {product.colors?.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-2.5 md:mb-3.5">
                    <h3 className="lbl text-ivory/45">{t('selectColor')}</h3>
                    <span className="text-[13px] text-ivory/75">
                      {colorName}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    {product.colors.map((color) => (
                      <button
                        type="button"
                        key={color.id}
                        title={color.name}
                        aria-label={color.name}
                        onClick={() => setSelectedColor(color.id)}
                        className={cn(
                          'size-11 rounded-full grid place-items-center transition-all cursor-pointer ring-offset-[3px] ring-offset-surface',
                          selectedColor === color.id
                            ? 'ring-2 ring-ivory'
                            : 'hover:ring-1 hover:ring-ivory/40',
                          availableFor(selectedSize, color.id) === 0 &&
                            'opacity-35',
                        )}
                      >
                        <span
                          style={{ background: colorToCss(color.name) }}
                          className="size-9 rounded-full border border-line-2 grid place-items-center"
                        >
                          {selectedColor === color.id && (
                            <Check
                              size={15}
                              className="text-ivory mix-blend-difference"
                            />
                          )}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {product.sizes?.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-2.5 md:mb-3.5">
                    <h3 className="lbl text-ivory/45">{t('selectSize')}</h3>
                    <span className="text-[13px] text-ivory/75">
                      {sizeName}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                    {sizes.map((size) => {
                      const age = sizeAge(size.name);
                      return (
                        <button
                          type="button"
                          key={size.id}
                          onClick={() => setSelectedSize(size.id)}
                          disabled={availableFor(size.id, selectedColor) === 0}
                          title={
                            availableFor(size.id, selectedColor) === 0
                              ? t('soldOut')
                              : undefined
                          }
                          className={cn(
                            'rounded-xl border text-[15px] md:text-[14px] transition-all cursor-pointer flex flex-col items-center justify-center',
                            age ? 'h-14' : 'h-12',
                            selectedSize === size.id
                              ? 'bg-ivory text-night border-ivory'
                              : 'border-line-2 text-ivory/70 hover:border-ivory/50 hover:text-ivory',
                            availableFor(size.id, selectedColor) === 0 &&
                              'line-through opacity-35 cursor-not-allowed hover:border-line-2 hover:text-ivory/70',
                          )}
                        >
                          {age ? (
                            <>
                              <span className="leading-tight">{age.cm}</span>
                              <span
                                className={cn(
                                  'text-[11px] md:text-[10px] leading-tight',
                                  selectedSize === size.id
                                    ? 'text-night/55'
                                    : 'text-ivory/40',
                                )}
                              >
                                {age.text}
                              </span>
                            </>
                          ) : (
                            size.name
                          )}
                        </button>
                      );
                    })}
                  </div>
                  {fits.length > 0 && (
                    <div className="mt-3 rounded-[16px] border border-line bg-surface-2/60 p-3 flex flex-col gap-2.5">
                      {forFit?.fit && (
                        <p className="text-[13px] leading-snug text-ivory">
                          {tf('fit', {
                            name: forFit.m.is_self ? tf('me') : forFit.m.name,
                            size:
                              heightAge(forFit.fit.size.name)?.cm ??
                              forFit.fit.size.name,
                          })}{' '}
                          <span className="text-ivory/55">
                            {forFit.m.height_cm &&
                            heightAge(forFit.fit.size.name)
                              ? tf('fit_height', { cm: forFit.m.height_cm })
                              : ''}{' '}
                            {forFit.fit.roomy ? tf('fit_roomy') : ''}
                          </span>
                        </p>
                      )}
                      <div className="flex flex-wrap gap-1.5">
                        {fits.map(({ m }) => (
                          <button
                            key={m.key}
                            type="button"
                            onClick={() => setForKey(m.key)}
                            className={cn(
                              'h-8 px-3 rounded-full border text-[12.5px] cursor-pointer',
                              forFit?.m.key === m.key
                                ? 'bg-ivory text-night border-ivory'
                                : 'border-line-2 text-ivory/70 hover:text-ivory',
                            )}
                          >
                            {m.is_self ? tf('me') : m.name}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => setForKey(null)}
                          className={cn(
                            'h-8 px-3 rounded-full border text-[12.5px] cursor-pointer',
                            !forFit
                              ? 'bg-ivory text-night border-ivory'
                              : 'border-line-2 text-ivory/70 hover:text-ivory',
                          )}
                        >
                          {tf('fit_other')}
                        </button>
                      </div>
                    </div>
                  )}
                  {firstHeight && (
                    <p className="mt-2.5 text-[12.5px] leading-snug text-ivory/45">
                      {ta('height_hint', {
                        cm: firstHeight.cm,
                        age: firstHeight.text,
                      })}
                    </p>
                  )}
                  {left !== null && left > 0 && left <= 5 && (
                    <p className="mt-2.5 text-[13px] text-amber-300/90">
                      {t('onlyLeft', { count: left })}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      window.dispatchEvent(
                        new CustomEvent('akbw:assistant', {
                          detail: { prompt: tUi('size_prompt') },
                        }),
                      )
                    }
                    className="mt-3 hidden md:inline-flex items-center gap-2 text-[13.5px] text-ivory border-b border-dashed border-line-2 pb-0.5 cursor-pointer hover:border-ivory/60"
                  >
                    <Sparkles size={14} /> {tUi('size_ai')}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      window.dispatchEvent(
                        new CustomEvent('akbw:assistant', {
                          detail: { prompt: tChat('ask_prompt'), ask: true },
                        }),
                      )
                    }
                    className="mt-3 ml-5 hidden md:inline-flex items-center gap-2 text-[13.5px] text-ivory border-b border-dashed border-line-2 pb-0.5 cursor-pointer hover:border-ivory/60"
                  >
                    <MessageCircle size={14} /> {tChat('ask_product')}
                  </button>
                </div>
              )}

              <div className="hidden md:flex gap-3">
                <div className="flex items-center justify-between h-[52px] w-[132px] shrink-0 rounded-full border border-line-2 px-2">
                  <button
                    type="button"
                    aria-label={t('quantity.decrease')}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="grid place-items-center size-9 rounded-full text-ivory/60 hover:text-ivory hover:bg-ivory/[0.06] cursor-pointer"
                  >
                    <Minus size={16} />
                  </button>
                  <span className="text-[16px] text-ivory tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    aria-label={t('quantity.increase')}
                    onClick={() =>
                      setQuantity((q) =>
                        left !== null ? Math.min(left, q + 1) : q + 1,
                      )
                    }
                    className="grid place-items-center size-9 rounded-full text-ivory/60 hover:text-ivory hover:bg-ivory/[0.06] cursor-pointer"
                  >
                    <Plus size={16} />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={soldOut}
                  className="pill pill-ivory flex-1 !h-[52px] cursor-pointer active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ShoppingBag size={16} />
                  {soldOut
                    ? t('soldOut')
                    : forFit &&
                        !forFit.m.is_self &&
                        forFit.fit?.size.id === selectedSize
                      ? `${t('addToCart')} — ${tf('for_name', { name: forFit.m.name })}`
                      : t('addToCart')}
                </button>
              </div>

              {/* AI kiyib ko'rish (faqat tizimga kirganlar uchun — sahifaning o'zida tekshiriladi) */}
              <Link
                href={`/try-on?product=${product.id}`}
                className="pill pill-ghost w-full !h-[52px] mt-3 hidden md:inline-flex"
              >
                <Sparkles size={16} />
                {tUi('try_on')}
              </Link>
              <div className="md:hidden grid grid-cols-2 gap-2">
                <Link
                  href={`/try-on?product=${product.id}`}
                  className="pill pill-ghost !px-3 !text-[11px]"
                >
                  {tUi('try_on_short')}
                </Link>
                <button
                  type="button"
                  onClick={() =>
                    window.dispatchEvent(
                      new CustomEvent('akbw:assistant', {
                        detail: { prompt: tUi('size_prompt') },
                      }),
                    )
                  }
                  className="pill pill-ghost !px-3 !text-[11px]"
                >
                  {tUi('size_ask')}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    window.dispatchEvent(
                      new CustomEvent('akbw:assistant', {
                        detail: { prompt: tChat('ask_prompt'), ask: true },
                      }),
                    )
                  }
                  aria-label={tChat('ask_product')}
                  className="pill pill-ghost !px-3 !text-[11px]"
                >
                  <MessageCircle size={15} />
                </button>
              </div>

              {product.description && (
                <div className="md:hidden rounded-[22px] border border-line bg-surface p-4 flex flex-col gap-2">
                  <span className="lbl text-ivory/45">{t('description')}</span>
                  <p className="text-ivory/70 leading-relaxed text-[16px]">
                    {product.description}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Telefon: ilovadagidek savollar, keyin sharhlar (tabsiz) */}
        <div className="md:hidden mt-7 flex flex-col gap-7">
          <div className="flex flex-col gap-3">
            <span className="lbl text-ivory/45">{t('tabs.faqs')}</span>
            <Suspense fallback={null}>
              <Faq activeTab="faqs" />
            </Suspense>
          </div>
          <div className="flex flex-col gap-3">
            <span className="lbl text-ivory/45">{t('tabs.reviews')}</span>
            <Suspense fallback={null}>
              <ReviewView activeTab="reviews" productId={id} />
            </Suspense>
          </div>
        </div>

        {/* Izohlar / savollar (kompyuter) */}
        <div className="hidden md:block mt-24">
          <div className="inline-flex p-1 rounded-full border border-line-2 bg-ivory/[0.03]">
            {[
              { name: t('tabs.reviews'), id: 'reviews' },
              { name: t('tabs.faqs'), id: 'faqs' },
            ].map((tab) => (
              <button
                type="button"
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'h-10 px-5 md:px-7 rounded-full lbl !tracking-[0.14em] transition-all cursor-pointer',
                  activeTab === tab.id
                    ? 'bg-ivory text-night'
                    : 'text-ivory/55 hover:text-ivory',
                )}
              >
                {tab.name}
              </button>
            ))}
          </div>
        </div>

        <div className="hidden md:block mt-8 mb-16">
          <Suspense fallback={<div className="text-ivory/40">…</div>}>
            <ReviewView activeTab={activeTab} productId={id} />
          </Suspense>

          <Suspense fallback={<div className="text-ivory/40">…</div>}>
            <Faq activeTab={activeTab} />
          </Suspense>
        </div>

        {/* O'xshash mahsulotlar */}
        {relatedProducts?.data?.length ? (
          <section className="hidden md:block mt-10 pt-16 border-t border-line">
            <div className="flex items-end justify-between mb-6 md:mb-8">
              <h2 className="serif text-[24px] md:text-[44px] leading-none text-ivory">
                {t('relatedProductsTitle')}
              </h2>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-2.5 gap-y-6 md:gap-x-3.5 md:gap-y-7">
              {relatedProducts.data.map((relatedProduct) => (
                <ProductCard key={relatedProduct.id} product={relatedProduct} />
              ))}
            </div>
          </section>
        ) : null}
      </div>

      {/* Telefonda pastda doim ko'rinadigan "savatga" paneli */}
      <div className="md:hidden fixed left-0 right-0 above-tabbar bottom-[calc(76px+env(safe-area-inset-bottom))] z-30 px-3 pb-2">
        <button
          type="button"
          onClick={handleAddToCart}
          disabled={soldOut}
          className="pill pill-ivory pill-cta w-full cursor-pointer active:scale-[0.98] shadow-[0_20px_40px_-12px_rgba(0,0,0,0.6)] disabled:opacity-40"
        >
          {soldOut
            ? t('soldOut')
            : forFit &&
                !forFit.m.is_self &&
                forFit.fit?.size.id === selectedSize
              ? `${t('addToCart')} — ${tf('for_name', { name: forFit.m.name })}`
              : t('addToCart')}
        </button>
      </div>
    </div>
  );
}
