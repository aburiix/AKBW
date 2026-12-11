'use client';

import React from 'react';
import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { useFactoryAuthStore } from '@/features/auth/model/auth.store';
import { useGetMeFactory } from '@/features/auth/lib/hooks';
import { NAV_GROUPS, isActive, stripLocale } from '@/widgets/layout/model/nav';
import BrandMark from '@/shared/ui/brand-mark';

type Props = {
  collapsed: boolean;
};

const onNavigate = () => {};

// Admin panel yon menyusi bilan bir xil uslub
export default function Sidebar({ collapsed }: Props) {
  const pathname = usePathname();
  const locale = (useParams()?.locale as string) || 'uz';
  const path = stripLocale(pathname);
  const { logout } = useFactoryAuthStore();
  const { data } = useGetMeFactory();
  const factory = data?.factory;

  const name: string = factory?.name || 'Hamkor';
  const initials = name
    .split(' ')
    .map((p: string) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <aside
      className={cn(
        'hidden md:flex sticky left-0 top-0 z-30 h-dvh flex-col bg-s1 border-r border-line overflow-hidden shrink-0',
        'transition-[width] duration-300',
        collapsed ? 'w-[76px]' : 'w-[264px]',
      )}
    >
      {/* Logo */}
      <Link
        href={`/${locale}/dashboard`}
        onClick={onNavigate}
        className={cn(
          'flex items-center gap-2.5 px-[22px] pt-[22px] pb-[18px] whitespace-nowrap',
          collapsed && 'md:justify-center md:px-0',
        )}
      >
        {collapsed ? (
          <span className="font-logo text-[20px] leading-none tracking-wide">AKBW</span>
        ) : (
          <BrandMark part="Hamkor" />
        )}
      </Link>

      {/* Navigatsiya */}
      <nav className="flex-1 overflow-y-auto no-scrollbar px-3 pb-3">
        {NAV_GROUPS.map((group) => (
          <div
            key={group.title}
            className={cn('mt-[18px]', collapsed && 'md:mt-2.5 md:pt-2.5 md:border-t md:border-line')}
          >
            <span className={cn('lbl block px-3 pb-2 whitespace-nowrap', collapsed && 'md:hidden')}>
              {group.title}
            </span>
            {group.items.map((item) => {
              const active = isActive(path, item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={`/${locale}${item.href}`}
                  onClick={onNavigate}
                  title={collapsed ? item.name : undefined}
                  className={cn(
                    'relative flex items-center gap-3 h-[38px] px-3 rounded-[10px] whitespace-nowrap text-[14px] transition-colors',
                    active ? 'bg-ivory text-on-ivory' : 'text-mute hover:bg-s2 hover:text-ink',
                    collapsed && 'md:justify-center md:px-0',
                  )}
                >
                  <Icon size={18} strokeWidth={1.6} className="shrink-0" />
                  <span className={cn(collapsed && 'md:hidden')}>{item.name}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Pastki qism */}
      <div className="border-t border-line p-3 grid gap-1">
        <Link
          href={`/${locale}/profile`}
          onClick={onNavigate}
          className={cn('flex items-center gap-2.5 p-2 rounded-xl whitespace-nowrap hover:bg-s2', collapsed && 'md:justify-center')}
        >
          <div className="w-[34px] h-[34px] rounded-full bg-bronze text-[#f6f0e6] grid place-items-center text-xs font-semibold shrink-0 overflow-hidden">
            {factory?.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={factory.logo} alt="" className="w-full h-full object-cover" />
            ) : (
              initials
            )}
          </div>
          <div className={cn('min-w-0', collapsed && 'md:hidden')}>
            <b className="block text-[13px] font-semibold truncate">{name}</b>
            <small className="text-mute2 text-[11.5px]">{factory?.phone || ''}</small>
          </div>
        </Link>
        <button
          onClick={logout}
          title="Chiqiş"
          className={cn(
            'flex items-center gap-3 h-[38px] px-3 rounded-[10px] text-sale hover:bg-s2 cursor-pointer whitespace-nowrap',
            collapsed && 'md:justify-center md:px-0',
          )}
        >
          <LogOut size={18} strokeWidth={1.6} />
          <span className={cn(collapsed && 'md:hidden')}>Chiqiş</span>
        </button>
      </div>
    </aside>
  );
}
