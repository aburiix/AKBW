'use client';

import React, { useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { Input } from '@/shared/ui/input';
import { Link, useRouter } from '@/shared/config/i18n/navigation';
import Loading from '@/widgets/loading/ui';
import { useFactories } from '../lib/hooks';
import SheetsCard from './SheetsCard';
import type { IFactory } from '@/shared/config/api/factory/factory.model';

type Row = IFactory & { _count?: { products: number; workers: number } };

const TYPES: { key: string; label: string; sub: string; href: string }[] = [
  {
    key: 'MCHJ',
    label: 'MChJ',
    sub: "mas'uliyati çeklangan jamiyat",
    href: '/factory/mchj',
  },
  {
    key: 'YATT',
    label: 'YaTT',
    sub: 'yakka tartibdagi tadbirkor',
    href: '/factory/yatt',
  },
  {
    key: 'JISMONIY',
    label: 'ÖÖBQ',
    sub: 'özini özi band qilgan',
    href: '/factory/oobq',
  },
  {
    key: '',
    label: 'Turi belgilanmagan',
    sub: 'eski röyxat',
    href: '/factory/boshqa',
  },
];
const TYPE_LABEL: Record<string, string> = {
  MCHJ: 'MChJ',
  YATT: 'YaTT',
  JISMONIY: 'ÖÖBQ',
};
const STATUS: Record<string, { label: string; cls: string }> = {
  PENDING: { label: 'Ariza', cls: 'bg-amber-50 text-amber-700' },
  ACTIVE: { label: 'Faol', cls: 'bg-green-50 text-green-700' },
  REJECTED: { label: 'Rad etilgan', cls: 'bg-red-50 text-red-700' },
  BLOCKED: { label: 'Bloklangan', cls: 'bg-gray-100 text-gray-600' },
};
const dt = (s?: string | Date | null) =>
  s
    ? new Date(s).toLocaleDateString('ru-RU', { timeZone: 'Asia/Tashkent' })
    : '—';

/**
 * Umumiy → Sotuvçilar: faqat umumiy köriniş (kim bor, qancha, qaysi turda).
 * Boshqaruv (tasdiqlaş, bloklaş, tahrirlaş, şartnoma) — Sotuvçilar bölimida (MChJ / YaTT / ÖÖBQ).
 */
export default function SellersOverview() {
  const router = useRouter();
  const { data, isLoading } = useFactories();
  const [q, setQ] = useState('');
  const all = (data?.data || []) as Row[];

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return all.filter(
      (f) =>
        !t ||
        f.name?.toLowerCase().includes(t) ||
        (f.legal_name ?? '').toLowerCase().includes(t) ||
        (f.phone ?? '').includes(t),
    );
  }, [all, q]);

  if (isLoading)
    return (
      <div className="flex items-center justify-center p-20">
        <Loading />
      </div>
    );

  const count = (fn: (f: Row) => boolean) => all.filter(fn).length;
  const tiles: [string, number, string?][] = [
    ['Jami sotuvçi', all.length],
    ['Faol', count((f) => f.status === 'ACTIVE'), 'text-green-700'],
    ['Yangi arizalar', count((f) => f.status === 'PENDING'), 'text-amber-700'],
    [
      'Rad etilgan / bloklangan',
      count((f) => f.status === 'REJECTED' || f.status === 'BLOCKED'),
      'text-red-600',
    ],
  ];
  const hasCounts = all.some((f) => f._count);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black uppercase tracking-tight">
          Sotuvçilar
        </h1>
        <p className="text-xs text-gray-400 font-bold uppercase tracking-widest">
          Umumiy köriniş · batafsil ma&apos;lumot va boshqaruv — Sotuvçilar
          bölimida
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {tiles.map(([k, v, tone]) => (
          <div
            key={k}
            className="bg-white rounded-2xl border border-gray-100 p-4"
          >
            <div className="text-[10px] font-bold uppercase tracking-widest text-gray-400">
              {k}
            </div>
            <div className={`text-2xl font-black mt-1 ${tone ?? ''}`}>{v}</div>
          </div>
        ))}
      </div>

      {/* turlar böyiça — bosilsa boshqaruv bölimiga ötadi */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {TYPES.map((t) => {
          const n = count((f) => (f.legal_type ?? '') === t.key);
          if (!t.key && !n) return null;
          return (
            <Link
              key={t.label}
              href={t.href}
              className="group bg-white rounded-2xl border border-gray-100 p-4 hover:border-gray-300 transition"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-black uppercase tracking-tight">
                  {t.label}
                </span>
                <ArrowRight
                  size={14}
                  className="text-gray-300 group-hover:text-black transition"
                />
              </div>
              <div className="text-2xl font-black mt-1">{n}</div>
              <div className="text-[11px] text-gray-400">{t.sub}</div>
            </Link>
          );
        })}
      </div>

      <div className="relative max-w-md">
        <Search
          size={16}
          className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
        />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Nomi, korxona yoki telefon böyiça qidirish"
          className="pl-11 h-11 rounded-2xl"
        />
      </div>

      <div className="bg-white rounded-[24px] border border-gray-100 shadow-sm overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="text-left text-[10px] uppercase tracking-widest text-gray-400 border-b border-gray-100">
              <th className="px-6 py-4">Sotuvçi</th>
              <th className="px-6 py-4">Turi</th>
              <th className="px-6 py-4">Holat</th>
              {hasCounts && <th className="px-6 py-4">Mahsulot</th>}
              <th className="px-6 py-4">Telefon</th>
              <th className="px-6 py-4">Qöşilgan</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="p-10 text-center text-gray-400 font-bold"
                >
                  Sotuvçi topilmadi
                </td>
              </tr>
            )}
            {rows.map((f) => {
              const st = STATUS[f.status] ?? {
                label: f.status,
                cls: 'bg-gray-100',
              };
              return (
                <tr
                  key={f.id}
                  onClick={() => router.push(`/factory/profile/${f.id}`)}
                  title="Profilni oçish"
                  className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50 cursor-pointer"
                >
                  <td className="px-6 py-3">
                    <div className="font-bold">{f.name}</div>
                    {f.legal_name && f.legal_name !== f.name && (
                      <div className="text-[11px] text-gray-400">
                        {f.legal_name}
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-3 text-gray-600">
                    {f.legal_type ? TYPE_LABEL[f.legal_type] : '—'}
                  </td>
                  <td className="px-6 py-3">
                    <span
                      className={`text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded ${st.cls}`}
                    >
                      {st.label}
                    </span>
                  </td>
                  {hasCounts && (
                    <td className="px-6 py-3 tabular-nums">
                      {f._count?.products ?? 0}
                    </td>
                  )}
                  <td className="px-6 py-3 tabular-nums text-gray-600">
                    {f.phone}
                  </td>
                  <td className="px-6 py-3 text-gray-400">{dt(f.createdAt)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* faqat egaga körinadi: hamma sotuvçilar jadvali Google Sheets'da */}
      <SheetsCard />
    </div>
  );
}
