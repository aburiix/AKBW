'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Building2,
  Phone,
  MapPin,
  Landmark,
  FileSignature,
  ShieldCheck,
  Package,
  ShoppingCart,
  Wallet,
  Check,
  X,
} from 'lucide-react';
import { Link } from '@/shared/config/i18n/navigation';
import { getFactoryProfileRequest } from '@/shared/config/api/factory/factory.requests';
import Loading from '@/widgets/loading/ui';

const LEGAL: Record<string, { label: string; back: string; href: string }> = {
  MCHJ: {
    label: "MChJ — mas'uliyati çeklangan jamiyat",
    back: 'MChJ',
    href: '/factory/mchj',
  },
  YATT: {
    label: 'YaTT — yakka tartibdagi tadbirkor',
    back: 'YaTT',
    href: '/factory/yatt',
  },
  JISMONIY: {
    label: 'ÖÖBQ — özini özi band qilgan jismoniy şaxs',
    back: 'ÖÖBQ',
    href: '/factory/oobq',
  },
};
const STATUS: Record<string, { label: string; cls: string }> = {
  PENDING: { label: 'Ariza', cls: 'bg-amber-50 text-amber-700' },
  ACTIVE: { label: 'Faol', cls: 'bg-green-50 text-green-700' },
  REJECTED: { label: 'Rad etilgan', cls: 'bg-red-50 text-red-700' },
  BLOCKED: { label: 'Bloklangan', cls: 'bg-gray-100 text-gray-600' },
};
const ITEM: Record<string, string> = {
  REVIEW: 'Tekşiruvda',
  PENDING: 'Kutilmoqda',
  SENT: 'Yuborilgan',
};

const sum = (n: number | null | undefined) =>
  `${Math.round(n ?? 0)
    .toLocaleString('ru-RU')
    .replace(/,/g, ' ')} söm`;
const dt = (s?: string | Date | null) =>
  s
    ? new Date(s)
        .toLocaleString('ru-RU', { timeZone: 'Asia/Tashkent' })
        .slice(0, 17)
    : '—';

function Card({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: any;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white rounded-[24px] border border-gray-100 shadow-sm p-6">
      <div className="flex items-center gap-2 mb-4">
        <Icon size={16} className="text-gray-400" />
        <h2 className="text-[11px] font-black uppercase tracking-widest">
          {title}
        </h2>
      </div>
      {children}
    </div>
  );
}

function Row({
  k,
  v,
  mono,
}: {
  k: string;
  v: React.ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="flex justify-between gap-4 py-2 border-b border-gray-50 last:border-0 text-sm">
      <span className="text-gray-400 shrink-0">{k}</span>
      <span
        className={`text-right break-all ${mono ? 'font-mono' : 'font-semibold'}`}
      >
        {v === null || v === undefined || v === '' ? '—' : v}
      </span>
    </div>
  );
}

const Yes = ({ at }: { at?: string | null }) =>
  at ? (
    <span className="inline-flex items-center gap-1 text-green-700">
      <Check size={14} /> {dt(at)}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-red-600">
      <X size={14} /> yöq
    </span>
  );

/** Admin: sotuvçi profili — barça ma'lumot bir joyda */
export default function SellerProfile({ id }: { id: number }) {
  const { data, isLoading, error } = useQuery({
    queryKey: ['factory-profile', id],
    queryFn: () => getFactoryProfileRequest(id),
  });

  if (isLoading)
    return (
      <div className="flex items-center justify-center p-20">
        <Loading />
      </div>
    );
  if (error || !data?.ok)
    return (
      <div className="p-10 text-center text-gray-500">Sotuvçi topilmadi</div>
    );

  const { factory: f, stats, balance, payouts, products, recent_items } = data;
  const legal = f.legal_type ? LEGAL[f.legal_type] : null;
  const st = STATUS[f.status] ?? { label: f.status, cls: 'bg-gray-100' };
  const isPerson = f.legal_type === 'JISMONIY';

  return (
    <div className="space-y-6">
      <Link
        href={legal?.href ?? '/factory'}
        className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-gray-400 hover:text-black"
      >
        <ArrowLeft size={14} /> {legal?.back ?? 'Barça sotuvçilar'}
      </Link>

      {/* sarlavha */}
      <div className="bg-white rounded-[24px] border border-gray-100 shadow-sm p-6 flex flex-wrap items-center gap-5">
        {f.logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={f.logo}
            alt=""
            className="w-20 h-20 rounded-2xl object-cover border border-gray-100"
          />
        ) : (
          <div className="w-20 h-20 rounded-2xl bg-gray-100 flex items-center justify-center text-2xl font-black text-gray-400">
            {f.name?.[0]?.toUpperCase()}
          </div>
        )}
        <div className="flex-1 min-w-[200px]">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-black uppercase tracking-tight">
              {f.name}
            </h1>
            <span
              className={`text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded ${st.cls}`}
            >
              {st.label}
            </span>
          </div>
          <div className="text-sm text-gray-500 mt-1">
            {legal?.label ?? 'Faoliyat şakli körsatilmagan (eski röyxat)'}
          </div>
          {f.description && (
            <div className="text-sm text-gray-600 mt-2">{f.description}</div>
          )}
        </div>
        <div className="text-xs text-gray-400 text-right">
          <div>ID: {f.id}</div>
          <div>Ariza: {dt(f.createdAt)}</div>
          {f.reject_reason && (
            <div className="text-red-600 mt-1">Sabab: {f.reject_reason}</div>
          )}
        </div>
      </div>

      {/* raqamlar */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        {[
          ['Mahsulotlar', `${stats.products}`, `${stats.published} sotuvda`],
          ['Ombordagi qoldiq', `${stats.stock_units} dona`, ''],
          [
            'Buyurtmalar',
            `${stats.orders}`,
            `oxirgisi: ${dt(stats.last_order_at)}`,
          ],
          ['Sotilgan', `${stats.items_sold} dona`, ''],
          [
            'Yetkazilgan savdo',
            sum(balance.earned),
            `komissiya ${sum(balance.commission)}`,
          ],
          ['AKBW qarzi', sum(balance.debt), `tölangan ${sum(balance.paid)}`],
        ].map(([k, v, s]) => (
          <div
            key={k}
            className="bg-white rounded-2xl border border-gray-100 p-4"
          >
            <div className="text-[10px] font-bold uppercase tracking-widest text-gray-400">
              {k}
            </div>
            <div className="text-lg font-black mt-1">{v}</div>
            {s && <div className="text-[11px] text-gray-400 mt-0.5">{s}</div>}
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card
          title={isPerson ? "Şaxsiy ma'lumotlar" : "Yuridik ma'lumotlar"}
          icon={Building2}
        >
          <Row
            k={isPerson || f.legal_type === 'YATT' ? 'F.I.Ş.' : 'Rasmiy nomi'}
            v={f.legal_name}
          />
          {f.legal_type === 'MCHJ' && <Row k="Direktor" v={f.director_name} />}
          <Row
            k={f.legal_type === 'MCHJ' ? 'STIR' : 'JŞŞIR / STIR'}
            v={f.bank_inn}
            mono
          />
          {isPerson && <Row k="Pasport" v={f.passport_masked} mono />}
          {isPerson && (
            <Row
              k="Özini özi band"
              v={f.self_employed ? 'Ha (tasdiqlagan)' : 'Yöq'}
            />
          )}
          <Row k="Brend logini" v={f.login} mono />
          <Row
            k="Telegram bot"
            v={f.telegram_linked ? 'Ulangan' : 'Ulanmagan'}
          />
          <Row k="Ishçilar" v={f.workers_count} />
        </Card>

        <Card title="Aloqa va yetkazish" icon={Phone}>
          <Row
            k="Telefon"
            v={
              f.phone ? (
                <a href={`tel:${f.phone}`} className="underline">
                  {f.phone}
                </a>
              ) : null
            }
          />
          <Row
            k="Manzil"
            v={
              <span className="inline-flex gap-1">
                <MapPin size={14} />
                {f.address}
              </span>
            }
          />
          <Row
            k="BTS filiali"
            v={
              f.bts_branch_code
                ? `${f.bts_region_code}-${f.bts_city_code}-${f.bts_branch_code}`
                : null
            }
            mono
          />
          <Row k="Jönatmalar" v={f.shipments_count} />
          <Row k="Tölov davri" v={f.payment_type} />
        </Card>

        <Card title="Bank rekvizitlari" icon={Landmark}>
          <Row k="Bank" v={f.bank_name} />
          <Row k="Hisob raqami" v={f.bank_account} mono />
          <Row k="MFO" v={f.bank_mfo} mono />
          <Row k="STIR / JŞŞIR" v={f.bank_inn} mono />
        </Card>

        <Card title="Şartnoma va komissiya" icon={FileSignature}>
          <Row k="Şartnoma söralgan" v={dt(f.contract_requested_at)} />
          <Row k="Imzolangan" v={<Yes at={f.contract_signed_at} />} />
          <Row k="Şartnoma raqami" v={f.contract_number} mono />
          <Row k="Joriy komissiya" v={`${f.commission_percent}%`} />
          {f.commission_rates?.length > 0 && (
            <div className="mt-2 text-xs text-gray-500 space-y-1">
              {f.commission_rates.map((r: any) => (
                <div key={r.id} className="flex justify-between">
                  <span>{dt(r.effective_from)} dan</span>
                  <span className="font-semibold">
                    {r.percent}% {r.admin_name ? `· ${r.admin_name}` : ''}
                  </span>
                </div>
              ))}
            </div>
          )}
          <Row k="Login-parol yuborilgan" v={dt(f.credentials_sent_at)} />
        </Card>

        <Card title="Roziliklar (qonun bo'yiça)" icon={ShieldCheck}>
          <Row k="Oferta" v={<Yes at={f.terms_accepted_at} />} />
          <Row k="Oferta tahriri" v={f.terms_version} />
          <Row k="Rozilik IP" v={f.terms_accepted_ip} mono />
          <Row k="Şaxsiy ma'lumotlar" v={<Yes at={f.pd_consent_at} />} />
          {isPerson && (
            <Row
              k="Pasportga alohida rozilik"
              v={<Yes at={f.passport_consent_at} />}
            />
          )}
        </Card>

        <Card title="Tölovlar (AKBW → sotuvçi)" icon={Wallet}>
          <Row k="Sotuvçiga tegişli" v={sum(balance.net)} />
          <Row k="Tölangan" v={sum(balance.paid)} />
          <Row k="Qarz" v={<b>{sum(balance.debt)}</b>} />
          <div className="mt-3 space-y-1 text-xs">
            {payouts.length === 0 && (
              <div className="text-gray-400">Hali töl ov qilinmagan</div>
            )}
            {payouts.map((p) => (
              <div key={p.id} className="flex justify-between">
                <span className="text-gray-500">
                  {dt(p.paid_at)} {p.note ? `· ${p.note}` : ''}
                </span>
                <span className="font-semibold">{sum(p.amount)}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card title={`Mahsulotlar (${products.length})`} icon={Package}>
        {products.length === 0 ? (
          <div className="text-sm text-gray-400">Hali mahsulot qöşilmagan</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[10px] uppercase tracking-widest text-gray-400 text-left">
                  <th className="py-2 pr-3">Mahsulot</th>
                  <th className="py-2 pr-3">Narx</th>
                  <th className="py-2 pr-3">Holat</th>
                  <th className="py-2 pr-3">Qoldiq</th>
                  <th className="py-2 pr-3">Sotilgan</th>
                  <th className="py-2">Qöşilgan</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id} className="border-t border-gray-50">
                    <td className="py-2 pr-3">
                      <div className="flex items-center gap-3">
                        {p.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={p.image}
                            alt=""
                            className="w-10 h-10 rounded-lg object-cover"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-gray-100" />
                        )}
                        <span className="font-semibold">{p.name}</span>
                      </div>
                    </td>
                    <td className="py-2 pr-3 whitespace-nowrap">
                      {sum(p.price)}
                      {p.discount > 0 && (
                        <span className="text-red-600 text-xs">
                          {' '}
                          −{p.discount}%
                        </span>
                      )}
                    </td>
                    <td className="py-2 pr-3">
                      {p.status === 'PUBLISHED' ? 'Sotuvda' : 'Qoralama'}
                    </td>
                    <td className="py-2 pr-3">{p.stock}</td>
                    <td className="py-2 pr-3">{p.sold}</td>
                    <td className="py-2 text-gray-400 whitespace-nowrap">
                      {dt(p.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Oxirgi buyurtmalar" icon={ShoppingCart}>
        {recent_items.length === 0 ? (
          <div className="text-sm text-gray-400">Hali buyurtma yöq</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[10px] uppercase tracking-widest text-gray-400 text-left">
                  <th className="py-2 pr-3">Buyurtma</th>
                  <th className="py-2 pr-3">Sana</th>
                  <th className="py-2 pr-3">Mahsulot</th>
                  <th className="py-2 pr-3">Soni</th>
                  <th className="py-2 pr-3">Narx</th>
                  <th className="py-2">Holat</th>
                </tr>
              </thead>
              <tbody>
                {recent_items.map((i) => (
                  <tr key={i.id} className="border-t border-gray-50">
                    <td className="py-2 pr-3">
                      <Link
                        href={`/orders?order=${i.orderId}`}
                        className="underline font-mono"
                      >
                        #{i.orderId}
                      </Link>
                    </td>
                    <td className="py-2 pr-3 text-gray-400 whitespace-nowrap">
                      {dt(i.createdAt)}
                    </td>
                    <td className="py-2 pr-3">
                      {i.product}
                      <span className="text-gray-400 text-xs">
                        {[i.size, i.color].filter(Boolean).length
                          ? ` · ${[i.size, i.color].filter(Boolean).join(', ')}`
                          : ''}
                      </span>
                    </td>
                    <td className="py-2 pr-3">{i.quantity}</td>
                    <td className="py-2 pr-3 whitespace-nowrap">
                      {sum(i.price * i.quantity)}
                    </td>
                    <td className="py-2">
                      {ITEM[i.item_state] ?? i.item_state}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
