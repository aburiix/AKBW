'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';
import Sidebar from '@/widgets/sidebar/ui';
import Header from '@/widgets/header/ui';
import { cn } from '@/shared/lib/utils';
import { BOTTOM_NAV, NAV_ITEMS, isActive, stripLocale } from '@/widgets/layout/model/nav';

const COLLAPSE_KEY = 'akbw-hst-sidebar-mini';

// Admin panel (admin.akbw.uz) bilan bir xil qobiq: chap menyu, sarlavha, telefonda pastki panel
export default function FactoryLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const locale = (useParams()?.locale as string) || 'uz';
  const path = stripLocale(pathname);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(COLLAPSE_KEY) === '1');
    } catch {}
  }, []);

  const toggleCollapse = () =>
    setCollapsed((v) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, v ? '0' : '1');
      } catch {}
      return !v;
    });

  const bottom = BOTTOM_NAV.map((h) => NAV_ITEMS.find((i) => i.href === h)!);

  return (
    <div className="min-h-dvh bg-bg text-ink flex">
      {/* yon menyu — faqat kompyuterda; telefonda pastki panel */}
      <Sidebar collapsed={collapsed} />

      <div className="flex-1 min-w-0 flex flex-col">
        <Header onCollapse={toggleCollapse} />
        <main
          key={pathname}
          className="akbw-main akbw-page-in flex-1 w-full max-w-[1480px] min-w-0 overflow-x-clip p-4 pb-28 md:p-7 md:pb-10"
        >
          {children}
        </main>
      </div>

      {/* mobil pastki panel */}
      <nav className="md:hidden fixed left-0 right-0 bottom-0 z-50 grid grid-cols-5 bg-[color-mix(in_srgb,var(--s1)_92%,transparent)] backdrop-blur-[14px] border-t border-line px-1 pt-1.5 pb-[calc(6px+env(safe-area-inset-bottom))]">
        {bottom.map((item) => {
          const Icon = item.icon;
          // Profil ichidagi sahifalar (Xabarchi, Bank…) ham Profil tugmasini yoqadi
          const active = item.href === '/profile' ? path.startsWith('/profile') : isActive(path, item.href);
          return (
            <Link
              key={item.href}
              href={`/${locale}${item.href}`}
              className={cn('grid justify-items-center gap-1 py-1.5 text-[10.5px]', active ? 'text-ink' : 'text-mute2')}
            >
              <Icon size={19} strokeWidth={1.6} />
              {item.short ?? item.name}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
