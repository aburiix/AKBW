'use client';

import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useFactoryAuthStore } from '@/features/auth/model/auth.store';
import { hasOwnerSession } from './owner';
import { useOwnerEnter } from './useOwnerEnter';
import OwnerBrandPicker from './OwnerBrandPicker';

/** Ega brend kabinetida bölsa — yuqorida ogohlantiruvçi tasma va brendni almaştiriş */
export default function OwnerBanner() {
  const [on, setOn] = useState(false);
  const factory = useFactoryAuthStore((s) => s.factory);
  const o = useOwnerEnter();
  useEffect(() => setOn(hasOwnerSession()), []);
  if (!on) return null;
  return (
    <>
      <div className="sticky top-0 z-50 flex items-center justify-center gap-3 bg-amber-400 text-black px-4 py-1.5 text-xs font-bold">
        <ShieldCheck size={14} />
        <span>
          Ega rejimi: siz «{factory?.name ?? 'brend'}» kabinetidasiz.
          Harakatlaringiz jurnalga yoziladi.
        </span>
        <button
          onClick={() => o.start()}
          className="underline underline-offset-2 cursor-pointer"
        >
          Boşqa brend
        </button>
      </div>
      {o.brands && (
        <OwnerBrandPicker
          brands={o.brands}
          busyId={o.busyId}
          onPick={o.pick}
          onClose={() => o.setBrands(null)}
        />
      )}
    </>
  );
}
