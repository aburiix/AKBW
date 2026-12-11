'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';
import { useTheme } from 'next-themes';
import { Moon, PanelLeft, Plus, Sun } from 'lucide-react';
import { useGetMeFactory } from '@/features/auth/lib/hooks';
import NotificationBell from '@/features/messenger/ui/NotificationBell';
import { pageTitle, stripLocale } from '@/widgets/layout/model/nav';
import BrandMark from '@/shared/ui/brand-mark';

type Props = {
  onCollapse: () => void;
};

const iconBtn =
  'relative w-[38px] h-[38px] grid place-items-center rounded-[10px] text-mute border border-line hover:text-ink hover:border-line2 transition-colors cursor-pointer shrink-0';

// Admin panel sarlavhasi bilan bir xil uslub
export default function Header({ onCollapse }: Props) {
  const pathname = usePathname();
  const locale = (useParams()?.locale as string) || 'uz';
  const { data } = useGetMeFactory();
  const factory = data?.factory;
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const isDark = mounted ? resolvedTheme === 'dark' : true;

  const title = pageTitle(stripLocale(pathname));

  return (
    <header className="sticky top-0 z-40 flex items-center gap-3 h-[60px] md:h-[68px] px-4 md:px-7 border-b border-line bg-[color-mix(in_srgb,var(--bg)_82%,transparent)] backdrop-blur-[14px]">
      <button
        className={`${iconBtn} hidden md:grid`}
        onClick={onCollapse}
        aria-label="Yon panelni yiğiş"
        title="Yon panelni yiğiş"
      >
        <PanelLeft size={18} strokeWidth={1.6} />
      </button>

      {/* Telefonda — logo (sahifa nomi sahifaning o'zida yozilgan), kompyuterda — brend nomi */}
      <Link href={`/${locale}/dashboard`} className="md:hidden flex-1 min-w-0 flex items-center gap-2" aria-label={title}>
        <BrandMark part="Hamkor" size="sm" />
      </Link>
      <div className="hidden md:block flex-1 min-w-0">
        <span className="lbl block">Hamkor paneli</span>
        <b className="block text-[15px] font-semibold truncate mt-1">{factory?.name || ' '}</b>
      </div>

      <button
        className={iconBtn}
        onClick={() => setTheme(isDark ? 'light' : 'dark')}
        aria-label="Mavzuni almaştiriş"
        title={isDark ? 'Kunduzgi rejim' : 'Tungi rejim'}
      >
        {isDark ? <Sun size={18} strokeWidth={1.6} /> : <Moon size={18} strokeWidth={1.6} />}
      </button>

      <NotificationBell />

      <Link
        href={`/${locale}/products/new`}
        className="hidden sm:inline-flex items-center gap-2 h-[38px] px-4 rounded-[10px] bg-ivory text-on-ivory font-medium text-[14px] hover:opacity-90 whitespace-nowrap"
      >
        <Plus size={18} strokeWidth={1.8} />
        Mahsulot
      </Link>

      <Link
        href={`/${locale}/profile`}
        title={factory?.name || 'Profil'}
        aria-label="Profil"
        className="hidden lg:flex w-[38px] h-[38px] rounded-full bg-bronze text-[#f6f0e6] items-center justify-center text-xs font-semibold shrink-0 overflow-hidden"
      >
        {factory?.logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={factory.logo} alt="" className="w-full h-full object-cover" />
        ) : (
          (factory?.name || 'H').slice(0, 2).toUpperCase()
        )}
      </Link>
    </header>
  );
}
