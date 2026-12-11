'use client';

import React from 'react';
import { Shirt, Truck, Wallet } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import BrandMark from '@/shared/ui/brand-mark';

const points = [
  {
    icon: Shirt,
    title: 'Mahsulotlaringiz akbw.uz da',
    text: 'Saytda, ilovada va Telegram kanalda — bir joydan boşqarasiz.',
  },
  {
    icon: Truck,
    title: 'Yetkaziş BTS orqali',
    text: 'Buyurtmani filialga topşirasiz, mijozgaça BTS yetkazadi.',
  },
  {
    icon: Wallet,
    title: 'Hisob-kitob şaffof',
    text: 'Har bir buyurtma va tölov kabinetda körinib turadi.',
  },
];

/** Kiriş va röyxatdan ötiş: çapda AKBW | HAMKOR haqida, öngda forma */
export default function AuthShell({
  children,
  wide,
}: {
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div
      className={cn(
        'w-full bg-white rounded-[40px] shadow-2xl shadow-black/5 border border-gray-100 overflow-hidden grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] my-6',
        wide ? 'max-w-6xl' : 'max-w-5xl',
      )}
    >
      <aside className="hidden lg:flex flex-col justify-between bg-black text-white p-10">
        <div>
          <p className="flex items-center gap-2.5">
            <BrandMark part="Hamkor" className="[&_*]:!text-current [&>span:nth-child(2)]:!bg-current/40" />
          </p>
          <p className="text-xs text-white/50 font-bold uppercase tracking-widest mt-2">
            Brendlar kabineti
          </p>
        </div>
        <ul className="space-y-7">
          {points.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-4">
              <div className="w-11 h-11 rounded-2xl bg-white/10 flex items-center justify-center shrink-0">
                <Icon size={20} />
              </div>
              <div>
                <p className="font-black text-sm uppercase tracking-wide">
                  {title}
                </p>
                <p className="text-sm text-white/60 mt-1 leading-relaxed">
                  {text}
                </p>
              </div>
            </li>
          ))}
        </ul>
        <p className="text-[10px] text-white/40 font-bold uppercase tracking-widest">
          akbw.uz
        </p>
      </aside>
      <div className="p-6 sm:p-12 flex flex-col justify-center">
        {/* telefonda çap panel yöq — logo forma tepasida */}
        <p className="lg:hidden flex items-center gap-2.5 mb-8">
          <BrandMark part="Hamkor" />
        </p>
        {children}
      </div>
    </div>
  );
}

export const authLabel =
  'text-[10px] uppercase tracking-widest font-black text-gray-400 ml-1';
export const authInput =
  'h-14 w-full px-4 rounded-2xl bg-white border border-gray-100 font-bold text-sm placeholder:text-gray-300 placeholder:font-medium focus:ring-4 focus:ring-black/5 focus:border-black outline-none transition-all';
