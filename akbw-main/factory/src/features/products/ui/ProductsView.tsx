'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  AlertCircle,
  Package,
} from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Skeleton } from '@/shared/ui/skeleton';
import { cn } from '@/shared/lib/utils';
import type {
  FactoryProduct,
  ProductStatus,
} from '@/shared/config/api/factory/product.requests';
import { useDeleteFactoryProduct, useFactoryProducts } from '../lib/hooks';

export const STATUS_LABEL: Record<ProductStatus, string> = {
  PUBLISHED: 'Sotuvda',
  PENDING: 'Tekşiruvda',
  REJECTED: 'Rad etilgan',
};

export const STATUS_STYLE: Record<ProductStatus, string> = {
  PUBLISHED: 'bg-green-50 text-green-600',
  PENDING: 'bg-amber-50 text-amber-600',
  REJECTED: 'bg-red-50 text-red-600',
};

type Tab = 'ALL' | ProductStatus;

const fmt = (n: number) => Math.round(n).toLocaleString('ru-RU');

export default function ProductsView() {
  const locale = (useParams()?.locale as string) || 'uz';
  const { data, isLoading, isError, refetch } = useFactoryProducts();
  const del = useDeleteFactoryProduct();
  const [tab, setTab] = useState<Tab>('ALL');
  const [q, setQ] = useState('');

  const products = data?.data ?? [];
  const counts = data?.counts;
  const list = useMemo(
    () =>
      products.filter(
        (p) =>
          (tab === 'ALL' || p.status === tab) &&
          (!q || p.name.toLowerCase().includes(q.toLowerCase())),
      ),
    [products, tab, q],
  );

  const onDelete = (p: FactoryProduct) => {
    if (confirm(`«${p.name}» öçirilsinmi? Bu amalni qaytarib bölmaydi.`))
      del.mutate(p.id);
  };

  const tabs: [Tab, string, number | undefined][] = [
    ['ALL', 'Hammasi', counts?.all],
    ['PUBLISHED', 'Sotuvda', counts?.published],
    ['PENDING', 'Tekşiruvda', counts?.pending],
    ['REJECTED', 'Rad etilgan', counts?.rejected],
  ];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h1 className="text-4xl font-black uppercase tracking-tighter">
            Mahsulotlar
          </h1>
          <p className="text-xs text-gray-400 font-bold uppercase tracking-widest mt-2">
            Yangi mahsulot admin tekşiruvidan keyin saytda çiqadi
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative group flex-1 md:flex-none">
            <Search
              className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-black transition-colors"
              size={18}
            />
            <input
              type="text"
              placeholder="Qidiriş..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="h-12 pl-12 pr-6 rounded-2xl bg-white border border-gray-100 font-bold text-sm focus:ring-4 focus:ring-black/5 focus:border-black outline-none transition-all w-full md:w-64"
            />
          </div>
          <Link href={`/${locale}/products/new`}>
            <Button aria-label="Mahsulot qöşiş" className="h-12 px-4 md:px-6 rounded-2xl bg-black text-white font-black uppercase tracking-widest text-[10px] shadow-xl shadow-black/10 hover:scale-[1.02] active:scale-95 transition-all cursor-pointer">
              <Plus size={18} className="md:mr-2" />
              <span className="hidden md:inline">Mahsulot qöşiş</span>
            </Button>
          </Link>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto -mx-4 px-4 md:mx-0 md:px-0 md:flex-wrap">
        {tabs.map(([key, label, n]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={cn(
              'shrink-0 rounded-full px-4 md:px-5 py-2.5 text-[10px] font-black uppercase tracking-widest transition-colors cursor-pointer',
              tab === key
                ? 'bg-black text-white'
                : 'bg-white border border-gray-100 text-gray-500 hover:text-black',
            )}
          >
            {label}
            {n !== undefined && <span className="ml-1.5 opacity-60">{n}</span>}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="grid gap-3 md:gap-6 grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-[380px] rounded-[32px]" />
          ))}
        </div>
      ) : isError ? (
        <div className="bg-white rounded-[32px] border border-gray-100 py-20 flex flex-col items-center gap-4 text-center">
          <p className="text-gray-400 font-black uppercase tracking-widest text-sm">
            Mahsulotlarni yuklab bölmadi
          </p>
          <Button
            variant="outline"
            onClick={() => void refetch()}
            className="h-11 rounded-2xl cursor-pointer"
          >
            Qayta uriniş
          </Button>
        </div>
      ) : list.length === 0 ? (
        <div className="bg-white rounded-[32px] border border-gray-100 py-20 flex flex-col items-center gap-4 text-center">
          <div className="w-16 h-16 rounded-2xl bg-gray-50 flex items-center justify-center text-gray-300">
            <Package size={28} />
          </div>
          <p className="text-gray-400 font-black uppercase tracking-widest text-sm">
            {products.length
              ? 'Bu bölimda mahsulot yöq'
              : 'Hali mahsulot qöşilmagan'}
          </p>
          {!products.length && (
            <Link href={`/${locale}/products/new`}>
              <Button className="h-12 px-6 rounded-2xl bg-black text-white font-black uppercase tracking-widest text-[10px] cursor-pointer">
                <Plus size={18} className="mr-2" />
                Birinçi mahsulotni qöşiş
              </Button>
            </Link>
          )}
        </div>
      ) : (
        <div className="grid gap-3 md:gap-6 grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {list.map((p) => {
            const final = p.discount
              ? p.price * (1 - p.discount / 100)
              : p.price;
            return (
              <div
                key={p.id}
                className="group bg-white rounded-[32px] border border-gray-100 overflow-hidden shadow-xl shadow-black/[0.03] flex flex-col"
              >
                <div className="relative aspect-[4/5] bg-gray-50 overflow-hidden">
                  {p.product_images[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={p.product_images[0]}
                      alt={p.name}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : null}
                  <span
                    className={cn(
                      'absolute top-2.5 left-2.5 md:top-4 md:left-4 px-2.5 md:px-3 py-1 rounded-full backdrop-blur-md text-[10px] font-black uppercase tracking-widest',
                      STATUS_STYLE[p.status],
                      'bg-s1/90', // rasm ustida ham öqiladigan bölsin
                    )}
                  >
                    {STATUS_LABEL[p.status]}
                  </span>
                  {p.discount > 0 && (
                    <span className="absolute top-2.5 right-2.5 md:top-4 md:right-4 px-2.5 md:px-3 py-1 rounded-full bg-black text-white text-[10px] font-black">
                      −{p.discount}%
                    </span>
                  )}
                </div>
                <div className="p-3 md:p-5 flex-1 flex flex-col gap-2 md:gap-3">
                  <div>
                    <p className="font-black text-sm uppercase tracking-tight line-clamp-1">
                      {p.name}
                    </p>
                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mt-1 line-clamp-1">
                      #{p.id} ·{' '}
                      {p.categories.map((c) => c.name).join(', ') || '—'}
                    </p>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-[15px] md:text-lg font-black whitespace-nowrap">{fmt(final)} söm</span>
                    {p.discount > 0 && (
                      <span className="text-xs text-gray-400 line-through">
                        {fmt(p.price)}
                      </span>
                    )}
                  </div>
                  {/* Qoldiq: sotilganini tizim ayiradi */}
                  {p.stock_total === null ? (
                    <span className="w-fit px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 text-[10px] font-black uppercase tracking-widest">
                      Qoldiq kiritilmagan
                    </span>
                  ) : p.stock_total === 0 ? (
                    <span className="w-fit px-2.5 py-1 rounded-full bg-red-50 text-red-600 text-[10px] font-black uppercase tracking-widest">
                      Tugagan
                    </span>
                  ) : (
                    <span className="text-xs text-gray-500">
                      Qoldiq: <b className="text-black">{p.stock_total} dona</b>
                      {p.stock.some((s) => s.available === 0) && (
                        <span className="text-red-500">{" · ba'zi ölçam tugagan"}</span>
                      )}
                    </span>
                  )}
                  {p.status === 'REJECTED' && p.reject_reason && (
                    <div className="flex gap-2 rounded-2xl bg-red-50 p-3 text-xs text-red-600">
                      <AlertCircle size={16} className="shrink-0 mt-0.5" />
                      <span>
                        <b className="font-black">Sabab:</b> {p.reject_reason}
                      </span>
                    </div>
                  )}
                  <div className="mt-auto flex gap-2 pt-2">
                    <Link
                      href={`/${locale}/products/${p.id}`}
                      className="flex-1"
                    >
                      <Button
                        variant="outline"
                        className="w-full h-10 md:h-11 px-2 rounded-2xl font-black uppercase tracking-widest text-[10px] cursor-pointer"
                      >
                        <Pencil size={14} className="hidden md:inline mr-2" />
                        {p.status === 'REJECTED' ? 'Tuzatiş' : 'Tahrirlaş'}
                      </Button>
                    </Link>
                    {p.orders_count === 0 && (
                      <Button
                        variant="ghost"
                        onClick={() => onDelete(p)}
                        disabled={del.isPending}
                        className="h-10 w-10 md:h-11 md:w-11 shrink-0 rounded-2xl text-red-500 hover:bg-red-50 cursor-pointer"
                        aria-label="Öçiriş"
                      >
                        <Trash2 size={16} />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
