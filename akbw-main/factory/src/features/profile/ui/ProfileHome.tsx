'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  Camera,
  ChevronRight,
  CreditCard,
  KeyRound,
  Pencil,
  LogOut,
  MessageCircle,
  Phone,
  Truck,
  AlertCircle,
  Send,
  FileSignature,
  ShieldCheck,
  Loader2,
} from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Skeleton } from '@/shared/ui/skeleton';
import { cn } from '@/shared/lib/utils';
import { useGetMeFactory, useRequestContract } from '@/features/auth/lib/hooks';
import type { FactoryVerification } from '@/shared/config/api/factory/factoryAuth.requests';
import { useFactoryAuthStore } from '@/features/auth/model/auth.store';

// akbw.uz profilidagi qahva rangli fon
const HERO_BG =
  'radial-gradient(70% 90% at 80% 10%, #6e4a2e, #24180f 60%, #120d09)';

const STATUS: Record<string, { label: string; cls: string }> = {
  ACTIVE: { label: 'Faol', cls: 'bg-green-400/15 text-green-300' },
  PENDING: { label: 'Tekşiruvda', cls: 'bg-amber-400/15 text-amber-300' },
  REJECTED: { label: 'Rad etilgan', cls: 'bg-red-400/15 text-red-300' },
  BLOCKED: { label: 'Bloklangan', cls: 'bg-red-400/15 text-red-300' },
};

const fmtDate = (iso: string) => {
  const d = new Date(iso);
  const m = [
    'yanvar',
    'fevral',
    'mart',
    'aprel',
    'may',
    'iyun',
    'iyul',
    'avgust',
    'sentyabr',
    'oktyabr',
    'noyabr',
    'dekabr',
  ];
  return `${d.getFullYear()}-yil ${d.getDate()}-${m[d.getMonth()]}`;
};

function Stat({
  value,
  title,
  href,
}: {
  value?: number;
  title: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="bg-white rounded-[24px] border border-gray-100 p-5 hover:border-black transition-colors group"
    >
      <p className="text-3xl font-black tracking-tight">{value ?? '—'}</p>
      <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 mt-1 group-hover:text-black transition-colors">
        {title}
      </p>
    </Link>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-2">
      <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 ml-2">
        {title}
      </p>
      <div className="bg-white rounded-[28px] border border-gray-100 p-2 space-y-1">
        {children}
      </div>
    </section>
  );
}

function Row({
  icon: Icon,
  title,
  value,
  href,
  external,
  onClick,
  warn,
  danger,
}: {
  icon: React.ElementType;
  title: string;
  value?: string;
  href?: string;
  external?: boolean;
  onClick?: () => void;
  warn?: boolean;
  danger?: boolean;
}) {
  const body = (
    <>
      <div
        className={cn(
          'grid place-items-center size-11 shrink-0 rounded-2xl transition-colors',
          danger
            ? 'bg-red-50 text-red-500'
            : 'bg-gray-50 text-gray-600 group-hover:bg-black group-hover:text-white',
        )}
      >
        <Icon size={19} />
      </div>
      <span
        className={cn(
          'flex-1 text-left text-sm font-bold',
          danger && 'text-red-500',
        )}
      >
        {title}
      </span>
      {warn && (
        <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-600 text-[9px] font-black uppercase tracking-widest">
          Töldiring
        </span>
      )}
      {value && (
        <span className="text-xs text-gray-400 font-bold truncate max-w-[45%]">
          {value}
        </span>
      )}
      {!danger && (
        <ChevronRight
          size={18}
          className="text-gray-300 group-hover:text-black group-hover:translate-x-0.5 transition-all"
        />
      )}
    </>
  );
  const cls =
    'w-full flex items-center gap-4 p-2 pr-4 rounded-[20px] hover:bg-gray-50 transition-colors group cursor-pointer';
  if (href && external)
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
        {body}
      </a>
    );
  if (href)
    return (
      <Link href={href} className={cls}>
        {body}
      </Link>
    );
  return (
    <button type="button" onClick={onClick} className={cls}>
      {body}
    </button>
  );
}

/**
 * Verifikatsiya = AKBW bilan komissiya şartnomasi (Didox, ERI kaliti bilan).
 * Imzolanmaguncha qizil turadi va brend mahsuloti sotuvga çiqmaydi.
 */
function VerificationCard({
  v,
  bankHref,
}: {
  v: FactoryVerification;
  bankHref: string;
}) {
  const req = useRequestContract();
  if (v.verified) {
    return (
      <div className="flex gap-3 items-center rounded-[24px] bg-green-50 border border-green-100 p-5 text-sm text-green-800">
        <ShieldCheck size={22} className="shrink-0" />
        <p>
          <b>Verifikatsiyadan ötgansiz.</b> Şartnoma imzolangan
          {v.contract_number ? ` (№ ${v.contract_number})` : ''}
          {v.signed_at ? `, ${fmtDate(v.signed_at)}` : ''}.
        </p>
      </div>
    );
  }
  const needReq = v.requisites_missing.length > 0;
  return (
    <section className="rounded-[28px] border-2 border-red-200 bg-red-50 p-6 space-y-4">
      <div className="flex gap-3">
        <div className="grid place-items-center size-11 shrink-0 rounded-2xl bg-red-600 text-white">
          <FileSignature size={20} />
        </div>
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest text-red-500">
            Verifikatsiyadan ötilmagan
          </p>
          <h2 className="text-lg font-black text-red-700 leading-tight mt-0.5">
            Şartnoma imzolanmaguncha sotuv boşlanmaydi
          </h2>
        </div>
      </div>
      <ol className="space-y-2 text-sm text-red-900/80 list-decimal ml-5">
        <li>
          Profilda STIR (INN) va bank rekvizitlarini töldiring
          {needReq && (
            <>
              {' '}
              — <b>yetişmayapti: {v.requisites_missing.join(', ')}</b>
            </>
          )}
          .
        </li>
        <li>«Şartnoma söraş» tugmasini bosing.</li>
        <li>
          AKBW komissiya şartnomasini <b>Didox</b> orqali STIR ingizga yuboradi
          — ERI (E-IMZO) kalitingiz bilan imzolang.
        </li>
        <li>
          Imzolangaç profil yaşil böladi va mahsulotlaringiz sotuvga çiqadi.
        </li>
      </ol>
      <div className="flex flex-wrap items-center gap-3 pt-1">
        {needReq ? (
          <Link
            href={bankHref}
            className="h-11 px-5 rounded-2xl bg-red-600 hover:bg-red-700 text-white text-[10px] font-black uppercase tracking-widest inline-flex items-center"
          >
            Rekvizitlarni töldiriş
          </Link>
        ) : (
          <Button
            onClick={() => req.mutate()}
            disabled={req.isPending}
            className="h-11 px-5 rounded-2xl bg-red-600 hover:bg-red-700 text-white text-[10px] font-black uppercase tracking-widest cursor-pointer"
          >
            {req.isPending ? (
              <Loader2 className="animate-spin" size={16} />
            ) : v.requested_at ? (
              'Qayta söraş'
            ) : (
              'Şartnoma söraş'
            )}
          </Button>
        )}
        <a
          href="https://didox.uz"
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs font-bold text-red-700 underline underline-offset-4"
        >
          didox.uz
        </a>
        {v.requested_at && (
          <span className="text-xs text-red-700/70">
            Sörov yuborilgan: {fmtDate(v.requested_at)}
          </span>
        )}
      </div>
    </section>
  );
}

export default function ProfileHome() {
  const locale = (useParams()?.locale as string) || 'uz';
  const { data, isLoading, isError, refetch } = useGetMeFactory();
  const logout = useFactoryAuthStore((s) => s.logout);
  const [confirmLogout, setConfirmLogout] = useState(false);

  const f = data?.factory;
  const stats = data?.stats;
  const missing = data?.profile_missing ?? [];
  const to = (p: string) => `/${locale}${p}`;

  if (isLoading) {
    return (
      <div className="max-w-3xl space-y-6">
        <Skeleton className="h-48 rounded-[32px]" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-[24px]" />
          ))}
        </div>
        <Skeleton className="h-64 rounded-[28px]" />
      </div>
    );
  }
  if (isError || !f) {
    return (
      <div className="bg-white rounded-[32px] border border-gray-100 py-20 flex flex-col items-center gap-4">
        <p className="text-gray-400 font-black uppercase tracking-widest text-sm">
          Profilni yuklab bölmadi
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

  const st = STATUS[f.status] ?? STATUS.ACTIVE!;

  return (
    <div className="max-w-3xl space-y-6 pb-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Bosh qism: logotip, nom, aloqa — akbw.uz profili kabi */}
      <section
        style={{ backgroundImage: HERO_BG }}
        className="rounded-[32px] p-6 md:p-8 text-[#EFE8DB] flex flex-col sm:flex-row sm:items-center gap-5"
      >
        <Link
          href={to('/profile/edit')}
          className="relative shrink-0 self-start sm:self-auto group"
          aria-label="Profilni tahrirlaş"
        >
          <div className="size-24 rounded-full p-[2px] bg-[conic-gradient(from_200deg,#c8986a,#efe8db,#6b6e5f,#c8986a)]">
            <div className="w-full h-full rounded-full overflow-hidden bg-[#24180f] grid place-items-center">
              {f.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={f.logo}
                  alt={f.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-4xl font-black">
                  {f.name?.[0]?.toUpperCase() ?? 'A'}
                </span>
              )}
            </div>
          </div>
          <span className="absolute bottom-0 right-0 size-8 rounded-full bg-[#EFE8DB] text-[#13110f] grid place-items-center border-2 border-[#24180f] group-hover:bg-[#f6f0e6]">
            <Camera size={14} />
          </span>
        </Link>
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex items-start gap-3">
            <div className="flex-1 min-w-0 flex flex-wrap items-center gap-2">
              <h1 className="text-3xl font-black tracking-tight truncate">
                {f.name}
              </h1>
              <span
                className={cn(
                  'px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest',
                  st.cls,
                )}
              >
                {st.label}
              </span>
            </div>
            <Link
              href={to('/profile/edit')}
              className="shrink-0 h-9 px-4 rounded-full border border-[#EFE8DB]/25 text-[10px] font-black uppercase tracking-widest text-[#EFE8DB] hover:bg-[#EFE8DB]/10 transition-colors inline-flex items-center gap-1.5"
            >
              <Pencil size={13} />
              Tahrirlaş
            </Link>
          </div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-[#EFE8DB]/55">
            @{f.login} · {f.phone}
          </p>
          {f.description ? (
            <p className="text-sm text-[#EFE8DB]/75 leading-relaxed line-clamp-3">
              {f.description}
            </p>
          ) : (
            <Link
              href={to('/profile/edit')}
              className="inline-block text-sm text-[#EFE8DB]/60 underline underline-offset-4 hover:text-[#f6f0e6]"
            >
              Brend haqida qisqaça yozing
            </Link>
          )}
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#EFE8DB]/40">
            AKBW hamkori {fmtDate(f.createdAt)} dan
          </p>
        </div>
      </section>

      {data?.verification && (
        <VerificationCard
          v={data.verification}
          bankHref={to('/profile/bank')}
        />
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat
          value={stats?.products}
          title="Mahsulotlar"
          href={to('/products')}
        />
        <Stat value={stats?.published} title="Sotuvda" href={to('/products')} />
        <Stat value={stats?.orders} title="Buyurtmalar" href={to('/orders')} />
        <Stat
          value={stats?.workers}
          title="Telegram"
          href={to('/profile/xabarchi')}
        />
      </div>

      {missing.length > 0 && (
        <div className="flex gap-3 rounded-[24px] bg-amber-50 border border-amber-100 p-5 text-sm text-amber-800">
          <AlertCircle size={20} className="shrink-0" />
          <p>
            <b>Savdoni boşlaş uçun profilni töldiring:</b>{' '}
            {[
              missing.includes('bts') && 'BTS jönatiş filiali',
              missing.includes('bank') && 'bank rekvizitlari',
              missing.includes('telegram') && 'Hamkor botini ulaş (Xabarchi)',
            ]
              .filter(Boolean)
              .join(', ')}
            .
          </p>
        </div>
      )}

      <Section title="Brend">
        <Row
          icon={Pencil}
          title="Profilni tahrirlaş"
          value={f.address}
          href={to('/profile/edit')}
        />
        <Row
          icon={Truck}
          title="BTS jönatiş filiali"
          warn={missing.includes('bts')}
          value={f.bts_branch_code ? `Filial ${f.bts_branch_code}` : undefined}
          href={to('/profile/bts')}
        />
        <Row
          icon={CreditCard}
          title="Bank rekvizitlari"
          warn={missing.includes('bank')}
          value={f.bank_name ?? undefined}
          href={to('/profile/bank')}
        />
      </Section>

      <Section title="Xabarlar">
        <Row
          icon={Send}
          title="Xabarchi — Hamkor boti"
          warn={missing.includes('telegram')}
          value={stats?.workers ? `${stats.workers} ta ulangan` : undefined}
          href={to('/profile/xabarchi')}
        />
      </Section>

      <Section title="Xavfsizlik">
        <Row
          icon={KeyRound}
          title="Login va parol"
          href={to('/profile/password')}
        />
      </Section>

      <Section title="Yordam">
        <Row
          icon={Phone}
          title="Qöngiroq qiliş"
          value="+998 90 566 11 07"
          href="tel:+998905661107"
          external
        />
        <Row
          icon={MessageCircle}
          title="Telegram"
          value="@akbwuz"
          href="https://t.me/akbwuz"
          external
        />
      </Section>

      <Section title="Hisob">
        {confirmLogout ? (
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-3">
            <p className="flex-1 text-sm font-bold">Kabinetdan çiqasizmi?</p>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                onClick={() => setConfirmLogout(false)}
                className="h-11 rounded-2xl cursor-pointer"
              >
                Bekor qiliş
              </Button>
              <Button
                onClick={logout}
                className="h-11 rounded-2xl bg-red-600 hover:bg-red-700 text-white cursor-pointer"
              >
                Çiqiş
              </Button>
            </div>
          </div>
        ) : (
          <Row
            icon={LogOut}
            title="Çiqiş"
            danger
            onClick={() => setConfirmLogout(true)}
          />
        )}
      </Section>

      <p className="text-center text-[11px] tracking-[0.08em] text-gray-400">
        AKBW · Aburiix Kraft Brand Wear
      </p>
    </div>
  );
}
