'use client';

import React from 'react';
import { cn } from '@/shared/lib/utils';
import type {
  StockInput,
  StockItem,
} from '@/shared/config/api/factory/product.requests';

/**
 * Qoldiq jadvali: qatorlar — ölçamlar, ustunlar — ranglar. Sotuvçi har katakka hozir neçta borligini yozadi;
 * tizim sotilganini özi ayiradi.
 */

type Opt = { id: number; name: string };
export type StockDraft = Record<string, string>;

export const cellKey = (sizeId: number | null, colorId: number | null) =>
  `${sizeId ?? '-'}:${colorId ?? '-'}`;

/** Mavjud qoldiqdan qoralama (hozir bor soni) */
export const draftFrom = (stock: StockItem[]): StockDraft =>
  Object.fromEntries(
    stock.map((s) => [cellKey(s.sizeId, s.colorId), String(s.available)]),
  );

/** Qoralama → API; null — katak bo'sh (töldirilmagan) */
export function toStockInput(
  draft: StockDraft,
  sizes: Opt[],
  colors: Opt[],
): StockInput[] | null {
  const out: StockInput[] = [];
  const ss = sizes.length ? sizes : [null];
  const cs = colors.length ? colors : [null];
  for (const s of ss)
    for (const c of cs) {
      const v = draft[cellKey(s?.id ?? null, c?.id ?? null)];
      if (v === undefined || v === '') return null;
      out.push({
        sizeId: s?.id ?? null,
        colorId: c?.id ?? null,
        quantity: Number(v),
      });
    }
  return out;
}

export default function StockEditor({
  sizes,
  colors,
  value,
  onChange,
  current,
}: {
  sizes: Opt[];
  colors: Opt[];
  value: StockDraft;
  onChange: (v: StockDraft) => void;
  /** saqlangan qoldiq (sotilganini körsatiş uçun) */
  current?: StockItem[];
}) {
  if (!sizes.length || !colors.length) {
    return (
      <p className="text-sm text-gray-400">
        Avval ölçam va ranglarni tanlang — keyin har biri uçun neçta borligini
        yozasiz.
      </p>
    );
  }
  const cur = new Map(
    (current ?? []).map((s) => [cellKey(s.sizeId, s.colorId), s]),
  );
  const set = (k: string, v: string) =>
    onChange({ ...value, [k]: v.replace(/\D/g, '').slice(0, 6) });
  const total = Object.values(value).reduce((a, v) => a + (Number(v) || 0), 0);

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto -mx-2 px-2">
        <table className="border-separate border-spacing-1.5">
          <thead>
            <tr>
              <th />
              {colors.map((c) => (
                <th
                  key={c.id}
                  className="text-[10px] font-black uppercase tracking-widest text-gray-400 px-1 text-left whitespace-nowrap"
                >
                  {c.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sizes.map((s) => (
              <tr key={s.id}>
                <td className="text-xs font-black pr-2 whitespace-nowrap">
                  {s.name}
                </td>
                {colors.map((c) => {
                  const k = cellKey(s.id, c.id);
                  const saved = cur.get(k);
                  const empty = value[k] === undefined || value[k] === '';
                  const zero = value[k] === '0';
                  return (
                    <td key={c.id} className="align-top">
                      <input
                        inputMode="numeric"
                        value={value[k] ?? ''}
                        onChange={(e) => set(k, e.target.value)}
                        placeholder="—"
                        aria-label={`${s.name} / ${c.name} qoldiği`}
                        className={cn(
                          'h-11 w-20 px-3 rounded-xl border bg-white font-bold text-sm outline-none focus:border-black focus:ring-4 focus:ring-black/5',
                          empty
                            ? 'border-amber-300'
                            : zero
                              ? 'border-red-200 text-red-500'
                              : 'border-gray-100',
                        )}
                      />
                      {saved && saved.sold > 0 && (
                        <p className="text-[10px] text-gray-400 mt-0.5 pl-1">
                          sotildi {saved.sold}
                        </p>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-gray-500">
        Jami: <b className="text-black">{total} dona</b>. Har bir katakka hozir
        qölingizda neçta borligini yozing (yöq bölsa — 0). Sotilganini tizim özi
        ayiradi; «bor» deb yozib, aslida tugagan bölsa — javobgarlik sotuvçida.
      </p>
    </div>
  );
}
