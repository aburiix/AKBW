'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ImagePlus,
  Loader2,
  X,
  AlertCircle,
  Info,
  ChevronDown,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/shared/ui/button';
import { Skeleton } from '@/shared/ui/skeleton';
import { cn } from '@/shared/lib/utils';
import {
  uploadImageRequest,
  type FactoryProduct,
  type FactoryProductInput,
  type ProductTranslation,
} from '@/shared/config/api/factory/product.requests';
import {
  useCatalog,
  useCreateFactoryProduct,
  useFactoryProduct,
  useUpdateFactoryProduct,
  useUpdateStock,
} from '../lib/hooks';
import StockEditor, {
  draftFrom,
  toStockInput,
  type StockDraft,
} from './StockEditor';
import { STATUS_LABEL, STATUS_STYLE } from './ProductsView';
import {
  AGE_OPTIONS,
  AGE_ORDER,
  GENDER_OPTIONS,
  SIZE_GROUP_LABEL,
  inferAudience,
  sizeGroup,
  type AgeGroup,
  type Gender,
} from '@/shared/lib/audience';
import {
  PRICE_TIER_LABEL,
  thresholdsFor,
  tierOf,
} from '@/shared/lib/priceTier';

const MAX_IMAGES = 10;
const LANGS: { key: 'uz' | 'ru' | 'en'; label: string }[] = [
  { key: 'uz', label: 'Özbekça' },
  { key: 'ru', label: 'Ruscha' },
  { key: 'en', label: 'Inglizça' },
];

interface FormState {
  tr: Record<'uz' | 'ru' | 'en', { name: string; description: string }>;
  price: string;
  discount: string;
  images: string[];
  categories: number[];
  sizes: number[];
  colors: number[];
  weight: string;
  volume_x: string;
  volume_y: string;
  volume_z: string;
  gender: Gender | '';
  age_groups: AgeGroup[];
}

const empty: FormState = {
  tr: {
    uz: { name: '', description: '' },
    ru: { name: '', description: '' },
    en: { name: '', description: '' },
  },
  price: '',
  discount: '',
  images: [],
  categories: [],
  sizes: [],
  colors: [],
  weight: '',
  volume_x: '',
  volume_y: '',
  volume_z: '',
  gender: '',
  age_groups: [],
};

const fromProduct = (p: FactoryProduct): FormState => {
  const tr = structuredClone(empty.tr);
  for (const t of p.translations)
    if (tr[t.lang]) tr[t.lang] = { name: t.name, description: t.description };
  const num = (n: number) => (n ? String(n) : '');
  return {
    tr,
    price: String(p.price),
    discount: num(p.discount),
    images: p.product_images,
    categories: p.categories.map((c) => c.id),
    sizes: p.sizes.map((s) => s.id),
    colors: p.colors.map((c) => c.id),
    weight: num(p.weight),
    volume_x: num(p.volume_x),
    volume_y: num(p.volume_y),
    volume_z: num(p.volume_z),
    gender: p.gender ?? '',
    age_groups: p.age_groups ?? [],
  };
};

/** Forma → API ma'lumoti (raqamlar, bo'sh tarjimalarsiz) */
type Payload = Required<Omit<FactoryProductInput, 'stock' | 'gender'>> & {
  gender: Gender | '';
};

const toPayload = (f: FormState): Payload => ({
  price: Math.round(Number(f.price.replace(/\s/g, ''))),
  discount: f.discount ? Math.round(Number(f.discount)) : 0,
  product_images: f.images,
  categories: f.categories,
  sizes: f.sizes,
  colors: f.colors,
  translations: LANGS.map(({ key }) => ({
    lang: key,
    name: f.tr[key].name.trim(),
    description: f.tr[key].description.trim(),
  })).filter((t) => t.lang === 'uz' || t.name) as ProductTranslation[],
  weight: Number(f.weight.replace(',', '.')),
  volume_x: Number(f.volume_x.replace(',', '.')) || 0,
  volume_y: Number(f.volume_y.replace(',', '.')) || 0,
  volume_z: Number(f.volume_z.replace(',', '.')) || 0,
  gender: f.gender,
  age_groups: AGE_ORDER.filter((a) => f.age_groups.includes(a)),
});

const sameSet = (a: number[], b: number[]) =>
  a.length === b.length && a.every((x) => b.includes(x));

/** Faqat o'zgargan maydonlar — server narx/chegirma o'zgarishini alohida ko'radi (sotuvda qoladi) */
const diff = (next: Payload, prev: Payload): FactoryProductInput => {
  const out: FactoryProductInput = {};
  (Object.keys(next) as (keyof typeof next)[]).forEach((k) => {
    const a = next[k] as any;
    const b = prev[k] as any;
    const changed =
      k === 'categories' ||
      k === 'sizes' ||
      k === 'colors' ||
      k === 'age_groups'
        ? !sameSet(a, b)
        : JSON.stringify(a) !== JSON.stringify(b);
    // bo'sh jins yuborilmaydi (server faqat FEMALE/MALE/UNISEX qabul qiladi)
    if (changed && !(k === 'gender' && !a)) (out as any)[k] = a;
  });
  return out;
};

function validate(f: FormState): string | null {
  const p = toPayload(f);
  if (!p.translations[0]?.name) return 'Özbekça nomini yozing';
  if (!p.translations[0]?.description) return 'Özbekça tavsifini yozing';
  if (!p.product_images.length) return 'Kamida bitta rasm yuklang';
  if (!(p.price >= 1000)) return 'Narxni kiriting (kamida 1 000 söm)';
  if (p.discount < 0 || p.discount > 90)
    return 'Çegirma 0–90% oraliğida bölsin';
  if (!p.categories.length) return 'Kategoriyani tanlang';
  if (!p.gender) return 'Kim uçun: jinsni tanlang';
  if (!p.age_groups.length)
    return 'Kim uçun: kamida bitta yoş guruhini tanlang';
  if (!p.sizes.length) return 'Kamida bitta ölçam tanlang';
  if (!p.colors.length) return 'Kamida bitta rang tanlang';
  if (!(p.weight > 0)) return 'Oğirligini kiriting (kg)';
  if (p.weight > 50) return 'Oğirlik 50 kg dan oşmasin';
  return null;
}

const label = 'text-[10px] font-black uppercase tracking-widest text-gray-400';
const input =
  'h-12 w-full px-4 rounded-2xl bg-white border border-gray-100 font-bold text-sm focus:ring-4 focus:ring-black/5 focus:border-black outline-none transition-all';

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="bg-white rounded-[32px] border border-gray-100 p-6 md:p-8 space-y-5">
      <div>
        <h2 className="text-sm font-black uppercase tracking-widest">
          {title}
        </h2>
        {hint && <p className="text-xs text-gray-400 mt-1">{hint}</p>}
      </div>
      {children}
    </section>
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
        'px-4 py-2 rounded-full text-xs font-bold border transition-colors cursor-pointer',
        active
          ? 'bg-black text-white border-black'
          : 'bg-white border-gray-200 text-gray-600 hover:border-black',
      )}
    >
      {children}
    </button>
  );
}

/** Narx ostida: mahsulot qaysi toifaga tuşadi (Arzon / Standart / Premium) va şu kategoriya chegaralari */
function TierHint({
  price,
  t,
  noCategory,
}: {
  price: number;
  t: { mid: number; premium: number; category?: string };
  noCategory: boolean;
}) {
  const tier = tierOf(price, t);
  const n = (x: number) => x.toLocaleString('ru-RU');
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
      <span className="text-gray-400">Toifa:</span>
      <span className="px-3 py-1 rounded-full border border-gray-200 font-black uppercase tracking-widest text-[10px]">
        {PRICE_TIER_LABEL[tier]}
      </span>
      <span className="text-gray-400">
        {noCategory
          ? 'Kategoriyani tanlang — har bir kategoriyada çegara özgaça. '
          : t.category
            ? `«${t.category}» da: `
            : ''}
        Arzon — {n(t.mid)} sömgaça · Standart — {n(t.premium)} sömgaça · Premium —
        undan qimmat. Mijozlar şu toifalar böyiça saralaydi.
      </span>
    </div>
  );
}

export default function ProductForm({ productId }: { productId?: number }) {
  const router = useRouter();
  const locale = (useParams()?.locale as string) || 'uz';
  const isEdit = !!productId;
  const {
    data: productRes,
    isLoading: loadingProduct,
    isError,
  } = useFactoryProduct(productId ?? null);
  const product = productRes?.data;
  const catalog = useCatalog();
  const create = useCreateFactoryProduct();
  const update = useUpdateFactoryProduct();
  const saveStock = useUpdateStock();
  const [stock, setStock] = useState<StockDraft>({});
  const stockInitial = useRef<string>('{}');

  const [f, setF] = useState<FormState>(empty);
  const [showOtherLangs, setShowOtherLangs] = useState(false);
  const [uploading, setUploading] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const initial = useRef<FormState | null>(null);

  useEffect(() => {
    if (product) {
      const s = fromProduct(product);
      initial.current = s;
      setF(s);
      if (s.tr.ru.name || s.tr.en.name) setShowOtherLangs(true);
      const d = draftFrom(product.stock ?? []);
      stockInitial.current = JSON.stringify(d);
      setStock(d);
    }
  }, [product]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) =>
    setF((s) => ({ ...s, [k]: v }));
  const setTr = (
    lang: 'uz' | 'ru' | 'en',
    k: 'name' | 'description',
    v: string,
  ) =>
    setF((s) => ({ ...s, tr: { ...s.tr, [lang]: { ...s.tr[lang], [k]: v } } }));
  // «Kim uçun» ni sotuvchi özi tanlamaguncha kategoriyadan taxmin qilinadi
  const audienceTouched = useRef(false);
  const toggleAge = (a: AgeGroup) => {
    audienceTouched.current = true;
    setF((s) => ({
      ...s,
      age_groups: s.age_groups.includes(a)
        ? s.age_groups.filter((x) => x !== a)
        : [...s.age_groups, a],
    }));
  };
  const pickGender = (g: Gender) => {
    audienceTouched.current = true;
    set('gender', g);
  };
  const toggle = (k: 'categories' | 'sizes' | 'colors', id: number) =>
    setF((s) => ({
      ...s,
      [k]: s[k].includes(id) ? s[k].filter((x) => x !== id) : [...s[k], id],
    }));

  // Kategoriyalar: yuqori bo'lim → ichki kategoriyalar
  const groups = useMemo(
    () => catalog.categories.filter((c) => !c.parentId),
    [catalog.categories],
  );

  // kategoriya tanlanganda «Kim uçun» taxmini (yangi mahsulotda yoki belgilanmagan eski mahsulotda)
  const catKey = f.categories.join(',');
  useEffect(() => {
    if (audienceTouched.current || !groups.length) return;
    if (isEdit && (product?.gender || product?.age_groups?.length)) return;
    const refs = f.categories.flatMap((id) => {
      for (const g of groups) {
        if (g.id === id) return [{ name: g.name }];
        const c = g.children?.find((x) => x.id === id);
        if (c) return [{ name: c.name, parentName: g.name }];
      }
      return [];
    });
    const guess = inferAudience(refs);
    setF((s) => ({
      ...s,
      gender: guess.gender ?? s.gender,
      age_groups: guess.age_groups.length ? guess.age_groups : s.age_groups,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catKey, groups]);

  // ölçamlar guruhlab körsatiladi (harfli / raqamli / bolalar böyi)
  const sizeGroups = useMemo(() => {
    const m = new Map<string, { id: number; name: string }[]>();
    for (const s of catalog.sizes) {
      const g = sizeGroup(s.name);
      m.set(g, [...(m.get(g) ?? []), s]);
    }
    return (['letter', 'number', 'height', 'other'] as const)
      .filter((g) => m.has(g))
      .map((g) => ({
        key: g,
        label: SIZE_GROUP_LABEL[g],
        // raqamli va böy — öşiş tartibida (bolalar poyabzali 16–24 keyin qöşilgan)
        items:
          g === 'number' || g === 'height'
            ? [...m.get(g)!].sort(
                (a, b) => parseFloat(a.name) - parseFloat(b.name),
              )
            : m.get(g)!,
      }));
  }, [catalog.sizes]);

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const room = MAX_IMAGES - f.images.length;
    const list = Array.from(files).slice(0, room);
    if (files.length > room) toast.error(`Köpi bilan ${MAX_IMAGES} ta rasm`);
    for (const file of list) {
      if (file.size > 10 * 1024 * 1024) {
        toast.error(`${file.name}: 10 MB dan katta`);
        continue;
      }
      setUploading((n) => n + 1);
      try {
        const url = await uploadImageRequest(file);
        setF((s) => ({ ...s, images: [...s.images, url] }));
      } catch (e: any) {
        toast.error(
          e?.response?.data?.message || `${file.name}: yuklab bölmadi`,
        );
      } finally {
        setUploading((n) => n - 1);
      }
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  const makeMain = (i: number) =>
    setF((s) => ({
      ...s,
      images: [s.images[i]!, ...s.images.filter((_, j) => j !== i)],
    }));

  const payload = toPayload(f);
  const changes =
    isEdit && initial.current
      ? diff(payload, toPayload(initial.current))
      : null;
  const changedKeys = changes ? Object.keys(changes) : [];
  const priceOnly =
    changedKeys.length > 0 &&
    changedKeys.every((k) => k === 'price' || k === 'discount');
  const finalPrice = payload.discount
    ? payload.price * (1 - payload.discount / 100)
    : payload.price;
  const busy = create.isPending || update.isPending;

  // Qoldiq jadvali: yangi mahsulotda — tanlangan ölçam/ranglar; tahrirda — saqlangani
  const pick = (ids: number[], all: { id: number; name: string }[]) =>
    ids.map((id) => all.find((x) => x.id === id)).filter(Boolean) as {
      id: number;
      name: string;
    }[];
  const stockSizes =
    isEdit && product ? product.sizes : pick(f.sizes, catalog.sizes);
  const stockColors =
    isEdit && product ? product.colors : pick(f.colors, catalog.colors);
  const stockChanged = isEdit && JSON.stringify(stock) !== stockInitial.current;
  const dimsChanged =
    isEdit &&
    !!product &&
    (!sameSet(
      f.sizes,
      product.sizes.map((s) => s.id),
    ) ||
      !sameSet(
        f.colors,
        product.colors.map((c) => c.id),
      ));

  const submitStock = async () => {
    const input = toStockInput(stock, stockSizes, stockColors);
    if (!input)
      return toast.error(
        'Har bir ölçam/rang uçun qoldiqni yozing (yöq bölsa — 0)',
      );
    const r = await saveStock.mutateAsync({ id: productId!, stock: input });
    const d = draftFrom(r.data.stock ?? []);
    stockInitial.current = JSON.stringify(d);
    setStock(d);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validate(f);
    if (err) return toast.error(err);
    if (uploading) return toast.error('Rasmlar yuklanmoqda, biroz kuting');
    if (isEdit) {
      if (!changedKeys.length) return toast.info('Özgariş yöq');
      await update.mutateAsync({ id: productId!, ...changes });
    } else {
      const input = toStockInput(stock, stockSizes, stockColors);
      if (!input)
        return toast.error(
          'Qoldiqni kiriting: har bir ölçam/rang uçun neçta borligini (yöq bölsa — 0)',
        );
      await create.mutateAsync({
        ...payload,
        gender: payload.gender || undefined,
        stock: input,
      });
    }
    router.push(`/${locale}/products`);
  };

  if (isEdit && loadingProduct) {
    return (
      <div className="space-y-6 max-w-4xl">
        <Skeleton className="h-12 w-72 rounded-2xl" />
        <Skeleton className="h-64 rounded-[32px]" />
        <Skeleton className="h-64 rounded-[32px]" />
      </div>
    );
  }
  if (isEdit && (isError || !product)) {
    return (
      <div className="bg-white rounded-[32px] border border-gray-100 py-20 text-center space-y-4">
        <p className="text-gray-400 font-black uppercase tracking-widest text-sm">
          Mahsulot topilmadi
        </p>
        <Link
          href={`/${locale}/products`}
          className="text-sm font-bold underline"
        >
          Mahsulotlarga qaytiş
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="space-y-6 max-w-4xl pb-4 animate-in fade-in slide-in-from-bottom-4 duration-700"
    >
      <div className="flex items-center gap-4">
        <Link
          href={`/${locale}/products`}
          className="w-12 h-12 rounded-2xl bg-white border border-gray-100 flex items-center justify-center hover:border-black transition-colors"
          aria-label="Orqaga"
        >
          <ArrowLeft size={18} />
        </Link>
        <div>
          <h1 className="text-3xl font-black uppercase tracking-tighter">
            {isEdit ? 'Mahsulotni tahrirlaş' : 'Yangi mahsulot'}
          </h1>
          {product && (
            <span
              className={cn(
                'inline-block mt-1 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest',
                STATUS_STYLE[product.status],
              )}
            >
              {STATUS_LABEL[product.status]}
            </span>
          )}
        </div>
      </div>

      {product?.status === 'REJECTED' && product.reject_reason && (
        <div className="flex gap-3 rounded-[24px] bg-red-50 border border-red-100 p-5 text-sm text-red-700">
          <AlertCircle size={20} className="shrink-0" />
          <div>
            <p className="font-black uppercase tracking-widest text-[10px] mb-1">
              Admin rad etdi
            </p>
            <p>{product.reject_reason}</p>
            <p className="text-xs text-red-500 mt-2">
              Tuzatib saqlang — mahsulot qayta tekşiruvga ketadi.
            </p>
          </div>
        </div>
      )}
      {!isEdit && (
        <div className="flex gap-3 rounded-[24px] bg-blue-50 border border-blue-100 p-5 text-sm text-blue-800">
          <Info size={20} className="shrink-0" />
          <p>
            Mahsulot avval admin tekşiruvidan ötadi. Tasdiqlangaç akbw.uz
            saytida va ilovada sotuvga çiqadi.
          </p>
        </div>
      )}

      <Section
        title="Rasmlar"
        hint={`1–${MAX_IMAGES} ta, birinçisi — asosiy. Oq yoki toza fon, kiyim aniq körinsin.`}
      >
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
          {f.images.map((src, i) => (
            <div
              key={src}
              className="relative aspect-[4/5] rounded-2xl overflow-hidden bg-gray-50 group border border-gray-100"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" className="w-full h-full object-cover" />
              {i === 0 ? (
                <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-black text-white text-[9px] font-black uppercase">
                  Asosiy
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => makeMain(i)}
                  className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-white/90 text-black text-[9px] font-black uppercase opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                >
                  Asosiy qiliş
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  set(
                    'images',
                    f.images.filter((_, j) => j !== i),
                  )
                }
                className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white/90 flex items-center justify-center hover:bg-red-50 hover:text-red-600 cursor-pointer"
                aria-label="Rasmni olib tashlaş"
              >
                <X size={14} />
              </button>
            </div>
          ))}
          {Array.from({ length: uploading }).map((_, i) => (
            <div
              key={`u${i}`}
              className="aspect-[4/5] rounded-2xl bg-gray-50 flex items-center justify-center border border-gray-100"
            >
              <Loader2 size={20} className="animate-spin text-gray-400" />
            </div>
          ))}
          {f.images.length + uploading < MAX_IMAGES && (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="aspect-[4/5] rounded-2xl border-2 border-dashed border-gray-200 flex flex-col items-center justify-center gap-2 text-gray-400 hover:border-black hover:text-black transition-colors cursor-pointer"
            >
              <ImagePlus size={22} />
              <span className="text-[10px] font-black uppercase tracking-widest">
                Rasm qöşiş
              </span>
            </button>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          hidden
          onChange={(e) => void onFiles(e.target.files)}
        />
      </Section>

      <Section
        title="Nomi va tavsifi"
        hint="Özbekça majburiy. Ruscha va inglizça — ixtiyoriy, bölsa mijozlar öz tilida köradi."
      >
        <div className="space-y-2">
          <label className={label}>Nomi (özbekça) *</label>
          <input
            className={input}
            maxLength={200}
            value={f.tr.uz.name}
            onChange={(e) => setTr('uz', 'name', e.target.value)}
            placeholder="Masalan: Erkaklar paxta futbolkasi, oversize"
          />
        </div>
        <div className="space-y-2">
          <label className={label}>Tavsifi (özbekça) *</label>
          <textarea
            className={cn(input, 'h-36 py-3 resize-y font-medium')}
            maxLength={5000}
            value={f.tr.uz.description}
            onChange={(e) => setTr('uz', 'description', e.target.value)}
            placeholder="Mato tarkibi, biçimi, parvarişi, ölçam böyiça maslahat…"
          />
        </div>
        <button
          type="button"
          onClick={() => setShowOtherLangs((v) => !v)}
          className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-gray-500 hover:text-black cursor-pointer"
        >
          <ChevronDown
            size={16}
            className={cn(
              'transition-transform',
              showOtherLangs && 'rotate-180',
            )}
          />
          Ruscha va inglizça
        </button>
        {showOtherLangs &&
          LANGS.slice(1).map(({ key, label: l }) => (
            <div key={key} className="grid gap-3 rounded-2xl bg-gray-50/60 p-4">
              <p className={label}>{l}</p>
              <input
                className={input}
                maxLength={200}
                value={f.tr[key].name}
                onChange={(e) => setTr(key, 'name', e.target.value)}
                placeholder="Nomi"
              />
              <textarea
                className={cn(input, 'h-28 py-3 resize-y font-medium')}
                maxLength={5000}
                value={f.tr[key].description}
                onChange={(e) => setTr(key, 'description', e.target.value)}
                placeholder="Tavsifi"
              />
            </div>
          ))}
      </Section>

      <Section title="Narx">
        <div className="grid sm:grid-cols-3 gap-4 items-end">
          <div className="space-y-2">
            <label className={label}>Narx, söm *</label>
            <input
              className={input}
              inputMode="numeric"
              value={f.price}
              onChange={(e) =>
                set('price', e.target.value.replace(/[^\d]/g, ''))
              }
              placeholder="149000"
            />
          </div>
          <div className="space-y-2">
            <label className={label}>Çegirma, %</label>
            <input
              className={input}
              inputMode="numeric"
              value={f.discount}
              onChange={(e) =>
                set(
                  'discount',
                  e.target.value.replace(/[^\d]/g, '').slice(0, 2),
                )
              }
              placeholder="0"
            />
          </div>
          <div className="h-12 flex items-center px-4 rounded-2xl bg-gray-50 text-sm">
            <span className="text-gray-400 mr-2">Mijoz töleydi:</span>
            <b>
              {payload.price
                ? `${Math.round(finalPrice).toLocaleString('ru-RU')} söm`
                : '—'}
            </b>
          </div>
        </div>
        {catalog.priceTiers && payload.price >= 1000 && (
          <TierHint
            price={payload.price}
            t={thresholdsFor(f.categories, catalog.priceTiers)}
            noCategory={!f.categories.length}
          />
        )}
      </Section>

      <Section title="Kategoriya *" hint="Mahsulot qaysi bölimda körinadi">
        {catalog.isLoading ? (
          <Skeleton className="h-24 rounded-2xl" />
        ) : (
          <div className="space-y-4">
            {groups.map((g) => (
              <div key={g.id} className="space-y-2">
                <p className={label}>{g.name}</p>
                <div className="flex flex-wrap gap-2">
                  {(g.children?.length ? g.children : [g]).map((c) => (
                    <Chip
                      key={c.id}
                      active={f.categories.includes(c.id)}
                      onClick={() => toggle('categories', c.id)}
                    >
                      {c.name}
                    </Chip>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Section>

      <Section
        title="Kim uçun *"
        hint="Mijozlar «Ayollar», «Bolalar 7–12 yoş» kabi filtrlar bilan topadi. Kategoriyadan taxmin qilinadi — tekşirib, keragini belgilang."
      >
        <div className="space-y-2">
          <p className={label}>Jinsi</p>
          <div className="flex flex-wrap gap-2">
            {GENDER_OPTIONS.map((g) => (
              <Chip
                key={g.value}
                active={f.gender === g.value}
                onClick={() => pickGender(g.value)}
              >
                {g.label}
              </Chip>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <p className={label}>Yoşi (bir neçtasini tanlaş mumkin)</p>
          <div className="flex flex-wrap gap-2">
            {AGE_OPTIONS.map((a) => (
              <Chip
                key={a.value}
                active={f.age_groups.includes(a.value)}
                onClick={() => toggleAge(a.value)}
              >
                {a.label}{' '}
                <span className="opacity-60 font-medium">{a.hint}</span>
              </Chip>
            ))}
          </div>
        </div>
      </Section>

      <Section title="Ölçamlar *" hint="Bor bölgan barça ölçamlarni belgilang">
        <div className="space-y-4">
          {sizeGroups.map((g) => (
            <div key={g.key} className="space-y-2">
              {sizeGroups.length > 1 && <p className={label}>{g.label}</p>}
              <div className="flex flex-wrap gap-2">
                {g.items.map((s) => (
                  <Chip
                    key={s.id}
                    active={f.sizes.includes(s.id)}
                    onClick={() => toggle('sizes', s.id)}
                  >
                    {s.name}
                  </Chip>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Ranglar *">
        <div className="flex flex-wrap gap-2">
          {catalog.colors.map((c) => (
            <Chip
              key={c.id}
              active={f.colors.includes(c.id)}
              onClick={() => toggle('colors', c.id)}
            >
              {c.name}
            </Chip>
          ))}
        </div>
      </Section>

      <Section
        title="Qoldiq *"
        hint="Har bir ölçam va rangdan hozir neçta bor. Sotilganda tizim özi ayiradi; 0 bölgan variantni mijoz tanlay olmaydi."
      >
        <StockEditor
          sizes={stockSizes}
          colors={stockColors}
          value={stock}
          onChange={setStock}
          current={product?.stock}
        />
        {isEdit && (
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              onClick={() => void submitStock()}
              disabled={!stockChanged || saveStock.isPending}
              className="h-11 px-6 rounded-2xl bg-black text-white font-black uppercase tracking-widest text-[10px] cursor-pointer"
            >
              {saveStock.isPending ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                'Qoldiqni saqlaş'
              )}
            </Button>
            <span className="text-xs text-gray-400">
              Qoldiq alohida saqlanadi — mahsulot qayta tekşiruvga ketmaydi.
            </span>
            {dimsChanged && (
              <span className="text-xs text-amber-600">
                Yangi ölçam/rang qöşdingiz: avval mahsulotni saqlang, keyin
                ularning qoldiğini kiriting.
              </span>
            )}
          </div>
        )}
      </Section>

      <Section
        title="Yetkaziş uçun"
        hint="BTS yetkaziş narxi oğirlik böyiça hisoblanadi (qadoq bilan)"
      >
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="space-y-2">
            <label className={label}>Oğirlik, kg *</label>
            <input
              className={input}
              inputMode="decimal"
              value={f.weight}
              onChange={(e) =>
                set('weight', e.target.value.replace(/[^\d.,]/g, ''))
              }
              placeholder="0.4"
            />
          </div>
          {(['volume_x', 'volume_y', 'volume_z'] as const).map((k, i) => (
            <div key={k} className="space-y-2">
              <label className={label}>
                {['Uzunlik', 'Eni', 'Balandlik'][i]}, sm
              </label>
              <input
                className={input}
                inputMode="decimal"
                value={f[k]}
                onChange={(e) => set(k, e.target.value.replace(/[^\d.,]/g, ''))}
                placeholder="—"
              />
            </div>
          ))}
        </div>
      </Section>

      {/* Saqlaş paneli: forma pastida yopişib turadi; telefonda pastki menyu ustida */}
      <div className="sticky bottom-[calc(64px+env(safe-area-inset-bottom))] md:bottom-4 z-30 rounded-2xl border border-line2 bg-[color-mix(in_srgb,var(--s1)_92%,transparent)] backdrop-blur-[14px] shadow-2xl shadow-black/30">
        <div className="px-4 md:px-6 py-3 md:py-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between">
          <p className="hidden sm:block text-xs text-gray-500">
            {!isEdit
              ? 'Saqlangaç mahsulot admin tekşiruviga ketadi.'
              : !changedKeys.length
                ? 'Özgariş yöq.'
                : priceOnly
                  ? 'Faqat narx özgaradi — mahsulot holati saqlanadi.'
                  : product?.status === 'PUBLISHED'
                    ? 'Diqqat: nom, rasm va boşqa özgarişlar qayta tekşiruvga ketadi — şu vaqtgaça mahsulot sotuvda bölmaydi.'
                    : 'Saqlangaç qayta tekşiruvga ketadi.'}
          </p>
          <div className="flex gap-3">
            <Link href={`/${locale}/products`} className="shrink-0">
              <Button
                type="button"
                variant="ghost"
                className="h-12 px-6 rounded-2xl font-black uppercase tracking-widest text-[10px] cursor-pointer"
              >
                Bekor qiliş
              </Button>
            </Link>
            <Button
              type="submit"
              disabled={
                busy || uploading > 0 || (isEdit && !changedKeys.length)
              }
              className="flex-1 sm:flex-none h-12 px-8 rounded-2xl bg-black text-white font-black uppercase tracking-widest text-[10px] shadow-xl shadow-black/10 cursor-pointer"
            >
              {busy ? (
                <Loader2 size={16} className="animate-spin" />
              ) : isEdit ? (
                'Saqlaş'
              ) : (
                'Tekşiruvga yuboriş'
              )}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}
