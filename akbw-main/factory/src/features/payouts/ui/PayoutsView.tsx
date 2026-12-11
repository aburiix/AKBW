'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Info, Wallet } from 'lucide-react';
import { Skeleton } from '@/shared/ui/skeleton';
import { Button } from '@/shared/ui/button';
import { formatPriceSync } from '@/shared/lib/formatPriceSync';
import { getMyPayoutsRequest } from '@/shared/config/api/factory/messenger.requests';
import { useFactoryAuthStore } from '@/features/auth/model/auth.store';

const som = (n: number) => `${formatPriceSync(n)} söm`;
const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

/** Brend: AKBW qarzi (balans) va to'lab berilganlar hisoboti */
export default function PayoutsView() {
  const token = useFactoryAuthStore((s) => s.token);
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['factoryPayouts'],
    queryFn: getMyPayoutsRequest,
    enabled: !!token,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });

  if (isLoading) {
    return (
      <div className="max-w-3xl space-y-6 py-10">
        <Skeleton className="h-48 rounded-[32px]" />
        <Skeleton className="h-64 rounded-[32px]" />
      </div>
    );
  }
  if (isError || !data) {
    return (
      <div className="max-w-3xl bg-white rounded-[32px] border border-gray-100 py-16 my-10 flex flex-col items-center gap-4">
        <p className="text-gray-400 font-black uppercase tracking-widest text-sm">
          Malumotni yuklab bölmadi
        </p>
        <Button
          variant="outline"
          onClick={() => void refetch()}
          className="rounded-2xl cursor-pointer"
        >
          Qayta uriniş
        </Button>
      </div>
    );
  }

  const { balance, payouts } = data;
  // komissiya misoli: 1 000 000 söm sotuvdan
  const exampleFee = Math.round((1_000_000 * balance.commission_percent) / 100);

  return (
    <div className="max-w-3xl space-y-6 py-10 pb-16">
      <div>
        <h1 className="text-4xl font-black uppercase tracking-tighter">
          Tölovlar
        </h1>
        <p className="text-xs text-gray-400 font-bold uppercase tracking-[0.2em] mt-2">
          AKBW sizga tölaydigan pul va tölab berilganlar
        </p>
      </div>

      <section className="rounded-[32px] bg-black text-white p-8">
        <p className="text-[10px] font-black uppercase tracking-widest text-white/50 flex items-center gap-2">
          <Wallet size={14} /> Balans — AKBW sizga tölaydi
        </p>
        <p className="text-4xl md:text-5xl font-black tracking-tight mt-3">
          {som(Math.max(0, balance.debt))}
        </p>
        {balance.debt <= 0 && balance.earned > 0 && (
          <p className="mt-3 text-sm text-green-300 flex items-center gap-2">
            <CheckCircle2 size={16} /> Hammasi tölab berilgan
          </p>
        )}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-6">
          <div className="rounded-2xl bg-white/10 p-4">
            <p className="text-[10px] font-black uppercase tracking-widest text-white/50">
              Jami sotuv (yetkazilgan)
            </p>
            <p className="text-lg font-black mt-1">{som(balance.earned)}</p>
          </div>
          <div className="rounded-2xl bg-white/10 p-4">
            <p className="text-[10px] font-black uppercase tracking-widest text-white/50">
              AKBW komissiyasi
            </p>
            <p className="text-lg font-black mt-1">
              −{som(balance.commission)}
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 p-4">
            <p className="text-[10px] font-black uppercase tracking-widest text-white/50">
              Jami tölab berilgan
            </p>
            <p className="text-lg font-black mt-1">{som(balance.paid)}</p>
          </div>
        </div>
      </section>

      <div className="flex gap-3 rounded-[24px] bg-s2 border border-line p-5 text-sm text-gray-700">
        <Info size={18} className="shrink-0 mt-0.5" />
        <p>
          Mahsulot xaridorga <b>yetkazilganda</b> uning narxi (narx × soni) AKBW
          komissiyasi ({balance.commission_percent}%) ayirilib balansga
          qöşiladi. Masalan, 1 000 000 söm sotuvdan {som(exampleFee)} komissiya,
          sizga {som(1_000_000 - exampleFee)}. AKBW pulni bank
          rekvizitlaringizga ötkazgaç, summa balansdan ayriladi va pastdagi
          röyxatga tuşadi. Xabar kabinetga va Hamkor botiga ham keladi. Stavka
          özgarsa, yangisi özgarişdan keyin qöşilgan mahsulotlarga qöllanadi;
          oldingi mahsulotlar qöşilgan kundagi stavkada qoladi.
        </p>
      </div>

      <section className="bg-white rounded-[32px] border border-gray-100 p-6 md:p-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-sm font-black uppercase tracking-widest">
            Tölab berilganlar
          </h2>
          <span className="text-xs text-gray-400 font-bold">
            {payouts.length} ta tölov
          </span>
        </div>
        {payouts.length === 0 ? (
          <p className="text-sm text-gray-400 py-10 text-center">
            Hali tölov bölmagan
          </p>
        ) : (
          <ul className="divide-y divide-gray-50">
            {payouts.map((p) => (
              <li key={p.id} className="flex items-center gap-4 py-4">
                <span className="size-10 rounded-xl bg-green-50 text-green-600 grid place-items-center shrink-0">
                  <CheckCircle2 size={18} />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold">{fmtDate(p.paid_at)}</p>
                  {p.note && (
                    <p className="text-xs text-gray-400 truncate">{p.note}</p>
                  )}
                </div>
                <p className="text-base font-black whitespace-nowrap">
                  {som(p.amount)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
