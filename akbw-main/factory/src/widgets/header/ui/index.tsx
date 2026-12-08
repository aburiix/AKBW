'use client';

import React from 'react';
import { useParams, usePathname } from 'next/navigation';
import Link from 'next/link';
import { CircleUserRound } from 'lucide-react';
import { useGetMeFactory } from '@/features/auth/lib/hooks';
import NotificationBell from '@/features/messenger/ui/NotificationBell';

export default function Header() {
  const pathname = usePathname();
  const locale = (useParams()?.locale as string) || 'uz';

  const { data: factoryData, isLoading, isError } = useGetMeFactory();

  const getPageTitle = (path: string) => {
    const parts = path.split('/');
    const page = parts[parts.length - 1];
    if (page === 'xabarchi') return 'Xabarchi';
    if (page === 'payouts') return 'Tölovlar';
    if (page === 'orders') return 'Buyurtmalar';
    if (parts.includes('profile')) return 'Profil';
    if (parts.includes('products')) {
      if (page === 'products') return 'Mahsulotlar';
      return page === 'new' ? 'Yangi mahsulot' : 'Tahrirlaş';
    }
    if (!page || page === 'uz' || page === 'en' || page === 'dashboard')
      return 'Statistika';
    return page.charAt(0).toUpperCase() + page.slice(1).replace('-', ' ');
  };

  if (isLoading) return null;

  // Optional: Redirect to login if error or no data
  // if (isError) window.location.replace("/login");

  const factory = factoryData?.factory;

  return (
    <header className="h-[80px] border-b border-gray-100 px-8 flex items-center justify-between sticky top-0 z-40 backdrop-blur-md bg-white/80">
      <div>
        <h1 className="text-xl font-black uppercase tracking-wider">
          {getPageTitle(pathname)}
        </h1>
        <div className="flex items-center gap-2 text-[10px] uppercase tracking-widest text-gray-400 font-bold">
          <span>Hamkor Paneli</span>
          <span className="w-1 h-1 rounded-full bg-gray-200" />
          <span className="text-black">{getPageTitle(pathname)}</span>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <NotificationBell />
        <div className="w-px h-8 bg-gray-100 mx-2" />
        <Link
          href={`/${locale}/profile`}
          title="Hisob — profil"
          aria-label="Hisob (profil)"
          className="flex items-center gap-3 rounded-2xl pl-3 pr-1 py-1 hover:bg-gray-50 transition-colors group"
        >
          <div className="text-right hidden sm:block">
            <p className="text-sm font-bold uppercase tracking-tight">
              {factory?.name || 'Hamkor'}
            </p>
            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">
              {factory?.phone || 'Telefon kiritilmagan'}
            </p>
          </div>
          {/* Hisob ikonkasi: logotip bo'lsa — logotip, bo'lmasa — foydalanuvchi belgisi */}
          <div className="w-11 h-11 rounded-full bg-black flex items-center justify-center text-white shadow-lg shadow-black/10 overflow-hidden ring-2 ring-transparent group-hover:ring-black/10 transition-all">
            {factory?.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={factory.logo}
                alt=""
                className="w-full h-full object-cover"
              />
            ) : (
              <CircleUserRound size={24} strokeWidth={1.75} />
            )}
          </div>
        </Link>
      </div>
    </header>
  );
}
