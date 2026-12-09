'use client';

import React, { useMemo, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { OwnerBrand } from './owner';

/** Ega uçun: qaysi brend kabinetiga kiriş */
export default function OwnerBrandPicker({
  brands,
  onPick,
  onClose,
  busyId,
}: {
  brands: OwnerBrand[];
  onPick: (b: OwnerBrand) => void;
  onClose: () => void;
  busyId: number | null;
}) {
  const [q, setQ] = useState('');
  const list = useMemo(
    () =>
      brands.filter((b) =>
        b.name.toLowerCase().includes(q.trim().toLowerCase()),
      ),
    [brands, q],
  );
  return (
    <div
      className="fixed inset-0 z-[100] bg-black/50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[80dvh] flex flex-col rounded-3xl bg-bg text-ink border border-gray-200 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-5 pb-3">
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">
              Ega rejimi
            </p>
            <h2 className="text-lg font-black">
              Qaysi brend kabinetiga kirasiz?
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-black cursor-pointer"
            aria-label="Yopiş"
          >
            <X size={20} />
          </button>
        </div>
        <div className="px-5 pb-3">
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Brend nomi…"
            className="w-full h-11 rounded-xl border border-gray-200 bg-transparent px-4 text-sm outline-none focus:border-black"
          />
        </div>
        <ul className="overflow-auto px-2 pb-3">
          {list.map((b) => (
            <li key={b.id}>
              <button
                onClick={() => onPick(b)}
                disabled={busyId !== null}
                className="w-full flex items-center justify-between gap-3 px-3 py-3 rounded-xl hover:bg-black/5 text-left cursor-pointer disabled:opacity-60"
              >
                <span className="text-sm font-bold truncate">
                  {b.name}
                  <span className="ml-2 text-[10px] font-semibold text-gray-400">
                    #{b.id}
                    {b.legal_type === 'JISMONIY' ? ' · jismoniy şaxs' : ''}
                  </span>
                </span>
                {busyId === b.id && (
                  <Loader2 size={16} className="animate-spin" />
                )}
              </button>
            </li>
          ))}
          {list.length === 0 && (
            <li className="px-3 py-6 text-sm text-gray-400 text-center">
              Topilmadi
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}
