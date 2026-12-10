'use client';

import React from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Skeleton } from '@/shared/ui/skeleton';
import { useGetMeFactory } from '@/features/auth/lib/hooks';
import type {
  FactoryLimits,
  FactoryProfile,
} from '@/shared/config/api/factory/factoryAuth.requests';
import {
  BankCard,
  BtsCard,
  EditProfileCard,
  LoginCard,
  PasswordCard,
} from './forms';
import XabarchiCard from '@/features/messenger/ui/XabarchiCard';

type Render = (
  f: FactoryProfile,
  back: () => void,
  limits?: FactoryLimits,
) => React.ReactNode;
const PAGES: Record<
  'edit' | 'bts' | 'bank' | 'password' | 'xabarchi',
  { title: string; render: Render }
> = {
  // saqlangach profilga qaytadi (akbw.uz «Profilni tahrirlash» kabi)
  edit: {
    title: 'Profilni tahrirlaş',
    render: (f, back, limits) => (
      <EditProfileCard f={f} limits={limits} onSaved={back} />
    ),
  },
  bts: { title: 'BTS jönatiş filiali', render: (f) => <BtsCard f={f} /> },
  bank: { title: 'Bank rekvizitlari', render: (f) => <BankCard f={f} /> },
  password: {
    title: 'Login va parol',
    render: (f, _back, limits) => (
      <div className="space-y-6">
        <LoginCard f={f} limits={limits} />
        <PasswordCard limits={limits} />
      </div>
    ),
  },
  xabarchi: { title: 'Xabarchi', render: () => <XabarchiCard /> },
};

export type ProfileSection = keyof typeof PAGES;

/** Profil ichki sahifasi: orqaga tugmasi + bitta forma */
export default function ProfileSubPage({
  section,
}: {
  section: ProfileSection;
}) {
  const locale = (useParams()?.locale as string) || 'uz';
  const router = useRouter();
  const back = () => router.push(`/${locale}/profile`);
  const { data, isLoading, isError, refetch } = useGetMeFactory();
  const page = PAGES[section];
  const f = data?.factory;

  return (
    <div className="max-w-3xl space-y-6 pb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center gap-4">
        <Link
          href={`/${locale}/profile`}
          className="w-12 h-12 rounded-2xl bg-white border border-gray-100 flex items-center justify-center hover:border-black transition-colors"
          aria-label="Profilga qaytiş"
        >
          <ArrowLeft size={18} />
        </Link>
        <h1 className="text-3xl font-black uppercase tracking-tighter">
          {page.title}
        </h1>
      </div>
      {isLoading ? (
        <Skeleton className="h-72 rounded-[32px]" />
      ) : isError || !f ? (
        <div className="bg-white rounded-[32px] border border-gray-100 py-16 flex flex-col items-center gap-4">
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
      ) : (
        // saqlangandan keyin forma yangi qiymatlardan qayta quriladi
        <div key={JSON.stringify(f)}>{page.render(f, back, data?.limits)}</div>
      )}
    </div>
  );
}
