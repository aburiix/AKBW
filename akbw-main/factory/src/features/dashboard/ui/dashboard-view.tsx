'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowDownRight,
  ArrowUpRight,
  Ban,
  Banknote,
  Package,
  Receipt,
  Send,
  ShoppingBag,
  Shirt,
  Star,
  Truck,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Skeleton } from '@/shared/ui/skeleton';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/lib/utils';
import { formatPriceSync } from '@/shared/lib/formatPriceSync';
import { useGetFactoryShipments } from '@/features/shipments/lib/hooks';
import { useGetFactoryStats } from '../lib/hooks';
import type { Period } from '../api/dashboard.requests';

const som = (n: number) => `${formatPriceSync(n)} söm`;
/** Qisqa yozuv: 1 250 000 → 1,3 mln */
const short = (n: number) =>
  n >= 1_000_000
    ? `${(n / 1_000_000).toFixed(1).replace('.', ',').replace(',0', '')} mln`
    : n >= 1_000
      ? `${Math.round(n / 1_000)} ming`
      : String(n);

const MONTHS = [
  'yan',
  'fev',
  'mar',
  'apr',
  'may',
  'iyun',
  'iyul',
  'avg',
  'sen',
  'okt',
  'noy',
  'dek',
];
const dayLabel = (iso: string) => {
  const [, m, d] = iso.split('-');
  return `${Number(d)} ${MONTHS[Number(m) - 1]}`;
};

const PERIODS: { value: Period; label: string }[] = [
  { value: 7, label: '7 kun' },
  { value: 30, label: '30 kun' },
  { value: 90, label: '90 kun' },
];

type RecentItem = {
  id: number;
  price: number;
  product?: { translations?: { name: string }[] };
  size?: { translations?: { name: string }[] };
};

/** Oldingi davrga nisbatan özgariş */
function Delta({
  value,
  prev,
  invert,
  unit = '%',
}: {
  value: number;
  prev: number;
  invert?: boolean;
  unit?: '%' | 'pp';
}) {
  if (!prev && !value) return <span className="text-gray-300">—</span>;
  const diff =
    unit === 'pp'
      ? Math.round((value - prev) * 10) / 10
      : prev
        ? Math.round(((value - prev) / prev) * 100)
        : null;
  if (diff === null) return <span className="text-green-600">yangi</span>;
  if (diff === 0) return <span className="text-gray-400">özgarmadi</span>;
  const up = diff > 0;
  const good = invert ? !up : up;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5',
        good ? 'text-green-600' : 'text-red-500',
      )}
    >
      <Icon size={13} />
      {up ? '+' : ''}
      {diff}
      {unit === 'pp' ? ' p.p.' : '%'}
    </span>
  );
}

function Kpi({
  title,
  value,
  icon: Icon,
  delta,
  dark,
}: {
  title: string;
  value: string;
  icon: React.ElementType;
  delta?: React.ReactNode;
  dark?: boolean;
}) {
  return (
    <div
      className={cn(
        'p-6 rounded-[28px] border flex flex-col gap-3',
        dark
          ? 'bg-black text-white border-black shadow-2xl shadow-black/20'
          : 'bg-white border-gray-100',
      )}
    >
      <div className="flex items-center justify-between">
        <p
          className={cn(
            'text-[10px] font-black uppercase tracking-widest',
            dark ? 'text-white/50' : 'text-gray-400',
          )}
        >
          {title}
        </p>
        <span
          className={cn(
            'size-9 rounded-xl grid place-items-center',
            dark ? 'bg-white/10' : 'bg-gray-50',
          )}
        >
          <Icon size={17} />
        </span>
      </div>
      <p
        className="text-[17px] md:text-xl font-black tracking-tight whitespace-nowrap"
        title={value}
      >
        {value}
      </p>
      <p className="text-[10px] font-bold uppercase tracking-widest">{delta}</p>
    </div>
  );
}

function Panel({
  title,
  hint,
  action,
  children,
  className,
}: {
  title: string;
  hint?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        'bg-white p-6 md:p-8 rounded-[32px] border border-gray-100',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <h2 className="text-sm font-black uppercase tracking-widest">
            {title}
          </h2>
          {hint && <p className="text-xs text-gray-400 mt-1">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

const STAGES = [
  { key: 'new', label: 'Yangi', cls: 'bg-blue-500' },
  { key: 'preparing', label: 'Tayyorlanmoqda', cls: 'bg-amber-400' },
  { key: 'shipping', label: 'Yölda', cls: 'bg-violet-500' },
  { key: 'delivered', label: 'Yetkazildi', cls: 'bg-green-500' },
  { key: 'cancelled', label: 'Bekor qilindi', cls: 'bg-red-400' },
] as const;

export function DashboardView() {
  const locale = (useParams()?.locale as string) || 'uz';
  const [days, setDays] = useState<Period>(30);
  const [metric, setMetric] = useState<'revenue' | 'orders'>('revenue');
  const { data, isLoading, isError, refetch, isFetching } =
    useGetFactoryStats(days);
  const { data: ordersData } = useGetFactoryShipments();
  const recentOrders = ((ordersData?.orderItems ?? []) as RecentItem[]).slice(
    0,
    5,
  );

  if (isLoading) {
    return (
      <div className="space-y-6 py-10">
        <Skeleton className="h-12 w-72 rounded-2xl" />
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-36 rounded-[28px]" />
          ))}
        </div>
        <Skeleton className="h-[380px] rounded-[32px]" />
      </div>
    );
  }
  if (isError || !data?.kpi) {
    return (
      <div className="bg-white rounded-[32px] border border-gray-100 py-20 my-10 flex flex-col items-center gap-4">
        <p className="text-gray-400 font-black uppercase tracking-widest text-sm">
          Statistikani yuklab bölmadi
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

  const { kpi, today, money, stages, series, top_products, catalog } = data;
  const stageTotal = STAGES.reduce((a, s) => a + stages[s.key], 0);
  const hasSales = series.some((d) => d.orders > 0);
  const to = (p: string) => `/${locale}${p}`;

  return (
    <div className="space-y-6 py-10 pb-16">
      {/* Sarlavha + davr */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="text-4xl font-black uppercase tracking-tighter">
            Statistika
          </h1>
          <p className="text-xs text-gray-400 font-bold uppercase tracking-[0.2em] mt-2">
            Faqat tölangan buyurtmalar · Toşkent vaqti
          </p>
        </div>
        <div className="inline-flex p-1 rounded-2xl bg-white border border-gray-100 self-start">
          {PERIODS.map((p) => (
            <button
              key={p.value}
              type="button"
              onClick={() => setDays(p.value)}
              className={cn(
                'h-10 px-5 rounded-xl text-[11px] font-black uppercase tracking-widest transition-colors cursor-pointer',
                days === p.value
                  ? 'bg-black text-white'
                  : 'text-gray-400 hover:text-black',
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Bugun */}
      <div className="flex flex-wrap items-center gap-x-8 gap-y-2 rounded-[24px] bg-s2 border border-line px-6 py-4 text-sm">
        <span className="text-[10px] font-black uppercase tracking-widest text-gray-500">
          Bugun
        </span>
        <span>
          <b>{today.orders}</b> ta buyurtma
        </span>
        <span>
          <b>{today.items}</b> dona mahsulot
        </span>
        <span>
          <b>{som(today.revenue)}</b> tuşum
        </span>
        {today.cancelled > 0 && (
          <span className="text-red-500">
            <b>{today.cancelled}</b> ta bekor qilindi
          </span>
        )}
      </div>

      {/* Asosiy körsatkiçlar */}
      <div
        className={cn(
          'grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4 transition-opacity',
          isFetching && 'opacity-60',
        )}
      >
        <Kpi
          dark
          title="Tuşum"
          value={som(kpi.revenue.value)}
          icon={Banknote}
          delta={<Delta {...kpi.revenue} />}
        />
        <Kpi
          title="Buyurtmalar"
          value={String(kpi.orders.value)}
          icon={ShoppingBag}
          delta={<Delta {...kpi.orders} />}
        />
        <Kpi
          title="Sotilgan dona"
          value={String(kpi.items.value)}
          icon={Package}
          delta={<Delta {...kpi.items} />}
        />
        <Kpi
          title="Örtaça çek"
          value={som(kpi.avg_check.value)}
          icon={Receipt}
          delta={<Delta {...kpi.avg_check} />}
        />
        <Kpi
          title="Bekor qiliş"
          value={`${kpi.cancel_rate.value}%`}
          icon={Ban}
          delta={<Delta {...kpi.cancel_rate} invert unit="pp" />}
        />
      </div>
      <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest -mt-2 ml-2">
        Özgariş — oldingi {days} kunga nisbatan
      </p>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Grafik */}
        <Panel
          className="xl:col-span-2"
          title="Sotuvlar dinamikasi"
          hint={`Kunlik, oxirgi ${days} kun`}
          action={
            <div className="inline-flex p-1 rounded-xl bg-gray-50">
              {(
                [
                  ['revenue', 'Tuşum'],
                  ['orders', 'Buyurtma'],
                ] as const
              ).map(([k, l]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setMetric(k)}
                  className={cn(
                    'h-8 px-3 rounded-lg text-[10px] font-black uppercase tracking-widest cursor-pointer',
                    metric === k ? 'bg-white shadow-sm' : 'text-gray-400',
                  )}
                >
                  {l}
                </button>
              ))}
            </div>
          }
        >
          <div className="h-[300px] w-full relative">
            {!hasSales && (
              <p className="absolute inset-0 grid place-items-center text-xs font-black uppercase tracking-widest text-gray-300 z-10 pointer-events-none">
                Bu davrda sotuv yöq
              </p>
            )}
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={series}
                margin={{ top: 10, right: 8, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="hstSales" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--star)" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="var(--star)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--line)"
                />
                <XAxis
                  dataKey="date"
                  tickFormatter={dayLabel}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={24}
                  tick={{ fill: 'var(--mute2)', fontSize: 10, fontWeight: 700 }}
                  dy={8}
                />
                <YAxis
                  width={56}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                  tickFormatter={(v: number) =>
                    metric === 'revenue' ? short(v) : String(v)
                  }
                  tick={{ fill: 'var(--mute2)', fontSize: 10, fontWeight: 700 }}
                />
                <Tooltip
                  labelFormatter={(l) => dayLabel(String(l))}
                  formatter={(v) =>
                    metric === 'revenue'
                      ? [som(Number(v)), 'Tuşum']
                      : [`${v} ta`, 'Buyurtma']
                  }
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid var(--line2)',
                    background: 'var(--s1)',
                    color: 'var(--text)',
                    boxShadow: '0 20px 25px -5px rgba(0,0,0,0.25)',
                    padding: '10px 14px',
                  }}
                  labelStyle={{ fontWeight: 900, fontSize: 11 }}
                />
                <Area
                  type="monotone"
                  dataKey={metric}
                  stroke="var(--star)"
                  strokeWidth={2.5}
                  fill="url(#hstSales)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        {/* Pul */}
        <Panel
          title="Pul"
          hint="Butun vaqt böyiça"
          action={
            <Link
              href={to('/payouts')}
              className="text-[10px] font-black uppercase tracking-widest text-gray-400 hover:text-black"
            >
              Tölovlar →
            </Link>
          }
        >
          <div className="space-y-3">
            <Link
              href={to('/payouts')}
              className="block rounded-2xl bg-black text-white p-5 hover:bg-gray-900 transition-colors"
            >
              <p className="text-[10px] font-black uppercase tracking-widest text-white/50 flex items-center gap-2">
                <Wallet size={14} /> Balans — AKBW sizga tölaydi
              </p>
              <p className="text-xl font-black mt-2 whitespace-nowrap">
                {som(Math.max(0, money.balance))}
              </p>
              <p className="text-[10px] text-white/40 font-bold mt-1">
                Yetkazilgan {som(money.delivered)}
                {money.commission
                  ? ` − komissiya ${som(money.commission)}`
                  : ''}{' '}
                − tölangan {som(money.paid)}
              </p>
            </Link>
            <div className="rounded-2xl bg-gray-50 p-5">
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 flex items-center gap-2">
                <Truck size={14} /> Yölda — yetkazilgaç balansga qöşiladi
              </p>
              <p className="text-xl font-black mt-2">
                {som(money.in_progress)}
              </p>
            </div>
            <div className="rounded-2xl bg-gray-50 p-5">
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 flex items-center gap-2">
                <Ban size={14} /> Bekor qilingan
              </p>
              <p className="text-xl font-black mt-2 text-gray-500">
                {som(money.cancelled)}
              </p>
            </div>
          </div>
        </Panel>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Buyurtma holatlari */}
        <Panel
          title="Buyurtma holatlari"
          hint={`Oxirgi ${days} kun · ${stageTotal} ta`}
        >
          {stageTotal > 0 && (
            <div className="flex h-3 rounded-full overflow-hidden bg-gray-100 mb-6">
              {STAGES.map((s) =>
                stages[s.key] ? (
                  <div
                    key={s.key}
                    className={s.cls}
                    style={{ width: `${(stages[s.key] / stageTotal) * 100}%` }}
                    title={`${s.label}: ${stages[s.key]}`}
                  />
                ) : null,
              )}
            </div>
          )}
          <ul className="space-y-3">
            {STAGES.map((s) => (
              <li key={s.key} className="flex items-center gap-3 text-sm">
                <span className={cn('size-2.5 rounded-full', s.cls)} />
                <span className="flex-1 font-bold">{s.label}</span>
                <span className="font-black">{stages[s.key]}</span>
                <span className="w-10 text-right text-xs text-gray-400">
                  {stageTotal
                    ? `${Math.round((stages[s.key] / stageTotal) * 100)}%`
                    : '—'}
                </span>
              </li>
            ))}
          </ul>
          {stages.new > 0 && (
            <Link
              href={to('/orders')}
              className="mt-6 block rounded-2xl bg-blue-50 text-blue-700 px-4 py-3 text-xs font-bold hover:bg-blue-100 transition-colors"
            >
              {stages.new} ta yangi buyurtma jönatişni kutyapti →
            </Link>
          )}
        </Panel>

        {/* Top mahsulotlar */}
        <Panel
          className="xl:col-span-2"
          title="Eng köp sotilganlar"
          hint={`Tuşum böyiça, oxirgi ${days} kun`}
        >
          {top_products.length === 0 ? (
            <p className="text-sm text-gray-400 py-8 text-center">
              Bu davrda sotilgan mahsulot yöq
            </p>
          ) : (
            <ul className="space-y-2">
              {top_products.map((p, i) => {
                const max = top_products[0]?.revenue || 1;
                return (
                  <li
                    key={p.id}
                    className="flex items-center gap-4 p-2 rounded-2xl hover:bg-gray-50 transition-colors"
                  >
                    <span className="w-5 text-center text-xs font-black text-gray-300">
                      {i + 1}
                    </span>
                    <div className="size-12 rounded-xl bg-gray-100 overflow-hidden shrink-0 grid place-items-center">
                      {p.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={p.image}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Shirt size={18} className="text-gray-400" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold truncate">{p.name}</p>
                      <div className="mt-1.5 h-1.5 rounded-full bg-gray-100 overflow-hidden">
                        <div
                          className="h-full bg-black rounded-full"
                          style={{ width: `${(p.revenue / max) * 100}%` }}
                        />
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-black">{som(p.revenue)}</p>
                      <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">
                        {p.qty} dona
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Katalog */}
        <Panel
          title="Katalog"
          action={
            <Link
              href={to('/products')}
              className="text-[10px] font-black uppercase tracking-widest text-gray-400 hover:text-black"
            >
              Mahsulotlar →
            </Link>
          }
        >
          <div className="grid grid-cols-2 gap-3">
            {(
              [
                ['Jami', catalog.total, 'text-black'],
                ['Sotuvda', catalog.published, 'text-green-600'],
                ['Tekşiruvda', catalog.review, 'text-amber-600'],
                ['Rad etilgan', catalog.rejected, 'text-red-500'],
              ] as const
            ).map(([l, v, c]) => (
              <div key={l} className="rounded-2xl bg-gray-50 p-4">
                <p className={cn('text-2xl font-black', c)}>{v}</p>
                <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 mt-1">
                  {l}
                </p>
              </div>
            ))}
          </div>
        </Panel>

        {/* Baho va Telegram */}
        <Panel title="Mijozlar bahosi">
          <div className="flex items-center gap-4">
            <div className="size-16 rounded-2xl bg-amber-50 grid place-items-center">
              <Star size={26} className="text-amber-500 fill-amber-400" />
            </div>
            <div>
              <p className="text-3xl font-black">
                {data.reviews.avg ?? '—'}
                <span className="text-base text-gray-300"> / 5</span>
              </p>
              <p className="text-xs text-gray-400 font-bold">
                {data.reviews.count} ta sharh
              </p>
            </div>
          </div>
          <Link
            href={to('/profile/xabarchi')}
            className={cn(
              'mt-6 flex items-center gap-3 rounded-2xl px-4 py-3 text-xs font-bold transition-colors',
              data.telegram
                ? 'bg-gray-50 hover:bg-gray-100'
                : 'bg-amber-50 text-amber-700 hover:bg-amber-100',
            )}
          >
            <Send size={16} />
            {data.telegram
              ? `Telegram: ${data.telegram} ta akkaunt ulangan`
              : 'Telegram ulanmagan — buyurtma xabarlari kelmaydi'}
          </Link>
        </Panel>

        {/* Songgi buyurtmalar */}
        <Panel
          title="Söngi buyurtmalar"
          action={
            <Link
              href={to('/orders')}
              className="text-[10px] font-black uppercase tracking-widest text-gray-400 hover:text-black"
            >
              Barçasi →
            </Link>
          }
        >
          {recentOrders.length === 0 ? (
            <p className="text-sm text-gray-400 py-8 text-center">
              Buyurtmalar yöq
            </p>
          ) : (
            <ul className="space-y-2">
              {recentOrders.map((item) => (
                <li key={item.id} className="flex items-center gap-3">
                  <span className="size-10 rounded-xl bg-gray-50 grid place-items-center text-gray-400 shrink-0">
                    <Package size={16} />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold truncate">
                      {item.product?.translations?.[0]?.name || 'Mahsulot'}
                    </p>
                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">
                      {item.size?.translations?.[0]?.name || 'Ölçamsiz'}
                    </p>
                  </div>
                  <p className="text-sm font-black shrink-0">
                    {formatPriceSync(item.price)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
