'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Bell, CheckCheck, Package, Send } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/shared/lib/utils';
import { useNotifications, useReadNotifications } from '../lib/hooks';

const ago = (iso: string) => {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'hozirgina';
  if (s < 3600) return `${Math.floor(s / 60)} daqiqa oldin`;
  if (s < 86400) return `${Math.floor(s / 3600)} soat oldin`;
  return new Date(iso).toLocaleDateString('ru-RU');
};

/** Sarlavhadagi qöngiroqça: yangi buyurtma va boşqa xabarlar (30 soniyada yangilanadi) */
export default function NotificationBell() {
  const locale = (useParams()?.locale as string) || 'uz';
  const { data } = useNotifications();
  const read = useReadNotifications();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const lastSeen = useRef<number | null>(null);

  const items = data?.data ?? [];
  const unread = data?.unread ?? 0;

  // yangi kelgan xabarni toast bilan körsatamiz (birinçi yuklaşda emas)
  useEffect(() => {
    if (!data) return;
    const top = data.data[0]?.id ?? 0;
    if (lastSeen.current !== null && top > lastSeen.current) {
      data.data
        .filter((n) => n.id > (lastSeen.current ?? 0) && !n.read_at)
        .slice(0, 3)
        .forEach((n) => toast(n.title, { description: n.body }));
    }
    lastSeen.current = top;
  }, [data]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node))
        setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const href = (link: string | null) =>
    link ? `/${locale}${link}` : `/${locale}/dashboard`;

  return (
    <div className="relative" ref={box}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={unread ? `Xabarlar: ${unread} ta yangi` : 'Xabarlar'}
        className="relative size-11 rounded-full grid place-items-center hover:bg-gray-50 transition-colors cursor-pointer"
      >
        <Bell size={21} strokeWidth={1.75} />
        {unread > 0 && (
          <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-black grid place-items-center">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-[360px] max-w-[calc(100vw-2rem)] bg-white rounded-[24px] border border-gray-100 shadow-2xl shadow-black/10 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <p className="text-xs font-black uppercase tracking-widest">
              Xabarlar
            </p>
            {unread > 0 && (
              <button
                type="button"
                onClick={() => read.mutate(undefined)}
                className="text-[10px] font-black uppercase tracking-widest text-gray-400 hover:text-black inline-flex items-center gap-1 cursor-pointer"
              >
                <CheckCheck size={14} />
                Hammasi öqildi
              </button>
            )}
          </div>
          {items.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-gray-400">
              Hozirça xabar yöq. Yangi buyurtma tuşsa, şu yerda körinadi.
            </p>
          ) : (
            <ul className="max-h-[420px] overflow-y-auto">
              {items.map((n) => {
                const Icon = n.type === 'NEW_ORDER' ? Package : Send;
                return (
                  <li key={n.id}>
                    <Link
                      href={href(n.link)}
                      onClick={() => {
                        setOpen(false);
                        if (!n.read_at) read.mutate([n.id]);
                      }}
                      className={cn(
                        'flex gap-3 px-5 py-3 hover:bg-gray-50 transition-colors',
                        !n.read_at && 'bg-amber-50/40',
                      )}
                    >
                      <span className="size-9 shrink-0 rounded-xl bg-black/5 grid place-items-center">
                        <Icon size={16} />
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="flex items-center gap-2">
                          <span className="text-sm font-bold truncate">
                            {n.title}
                          </span>
                          {!n.read_at && (
                            <span className="size-2 rounded-full bg-red-600 shrink-0" />
                          )}
                        </span>
                        <span className="block text-xs text-gray-500 truncate">
                          {n.body}
                        </span>
                        <span className="block text-[10px] text-gray-400 mt-0.5">
                          {ago(n.createdAt)}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
