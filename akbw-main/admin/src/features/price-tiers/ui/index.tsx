'use client';

import React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Info, Loader2 } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/lib/utils';
import { extractError } from '@/shared/lib/extractError';
import {
  getPriceTiersRequest,
  updatePriceTiersRequest,
  type IPriceTierCategory,
} from '@/shared/config/api/product/priceTier.request';

/** Kiritilgan qiymatlar (so'm, bo'shliqsiz matn); '' — ota bo'limdan meros */
type Draft = Record<number, { mid: string; premium: string }>;

const fmt = (n: number) => n.toLocaleString('ru-RU');
const digits = (s: string) => s.replace(/[^\d]/g, '').slice(0, 10);
const toNum = (s: string) => (s ? Number(s) : null);

const draftOf = (cats: IPriceTierCategory[]): Draft =>
  Object.fromEntries(
    cats.map((c) => [
      c.id,
      {
        mid: c.tier_mid_from != null ? String(c.tier_mid_from) : '',
        premium: c.tier_premium_from != null ? String(c.tier_premium_from) : '',
      },
    ]),
  );

export default function PriceTiers() {
  const locale = (useParams()?.locale as string) || 'uz';
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['price-tiers'],
    queryFn: getPriceTiersRequest,
  });
  const [draft, setDraft] = React.useState<Draft>({});
  React.useEffect(() => {
    if (data) setDraft(draftOf(data.categories));
  }, [data]);

  const save = useMutation({
    mutationFn: updatePriceTiersRequest,
    onSuccess: (r) => {
      toast.success(r.message);
      qc.invalidateQueries({ queryKey: ['price-tiers'] });
      qc.invalidateQueries({ queryKey: ['products'] });
    },
    onError: (e) => toast.error(extractError(e) || 'Saqlab bo‘lmadi'),
  });

  if (isLoading || !data)
    return (
      <div className="p-8 font-black uppercase tracking-widest text-xs text-gray-400">
        Yuklanmoqda...
      </div>
    );

  const def = data.default;
  const byId = new Map(data.categories.map((c) => [c.id, c]));
  const sections = data.categories.filter((c) => c.parentId == null);
  const childrenOf = (id: number) =>
    data.categories.filter((c) => c.parentId === id);

  // kiritilgan (saqlanmagan) qiymatlar bilan amaldagi chegara: o'zi → ota → standart
  const eff = (c: IPriceTierCategory) => {
    const own = draft[c.id];
    const parent = c.parentId != null ? byId.get(c.parentId) : undefined;
    const pd = parent ? draft[parent.id] : undefined;
    return {
      mid: toNum(own?.mid ?? '') ?? toNum(pd?.mid ?? '') ?? def.mid,
      premium:
        toNum(own?.premium ?? '') ?? toNum(pd?.premium ?? '') ?? def.premium,
    };
  };
  const inherited = (c: IPriceTierCategory) => {
    const parent = c.parentId != null ? byId.get(c.parentId) : undefined;
    return parent ? eff(parent) : def;
  };

  const changed = data.categories.filter((c) => {
    const d = draft[c.id];
    if (!d) return false;
    return (
      toNum(d.mid) !== c.tier_mid_from ||
      toNum(d.premium) !== c.tier_premium_from
    );
  });
  const invalid = data.categories.filter((c) => {
    const e = eff(c);
    return e.mid >= e.premium;
  });

  const set = (id: number, k: 'mid' | 'premium', v: string) =>
    setDraft((s) => ({
      ...s,
      [id]: { ...(s[id] ?? { mid: '', premium: '' }), [k]: digits(v) },
    }));

  const submit = () => {
    if (invalid.length)
      return toast.error(
        `«${invalid[0]!.name}»: «Standart» chegarasi «Premium» dan kichik bo‘lsin`,
      );
    save.mutate(
      changed.map((c) => ({
        id: c.id,
        tier_mid_from: toNum(draft[c.id]!.mid),
        tier_premium_from: toNum(draft[c.id]!.premium),
      })),
    );
  };

  const Row = ({ c, child }: { c: IPriceTierCategory; child?: boolean }) => {
    const e = eff(c);
    const inh = inherited(c);
    const d = draft[c.id] ?? { mid: '', premium: '' };
    const bad = e.mid >= e.premium;
    const n = c.counts ?? {};
    return (
      <tr
        className={cn(
          'border-b border-gray-50',
          !child && 'bg-gray-50/60',
          bad && 'bg-red-50',
        )}
      >
        <td className={cn('px-6 py-3', child && 'pl-12')}>
          <p
            className={cn(
              'text-sm tracking-tight',
              child ? 'font-bold' : 'font-black uppercase',
            )}
          >
            {c.name}
          </p>
          <p className="text-[11px] text-gray-400 mt-0.5">
            Arzon — {fmt(e.mid)} so‘mgacha · Standart — {fmt(e.mid)}–
            {fmt(e.premium)} · Premium — {fmt(e.premium)} dan
          </p>
        </td>
        {(['mid', 'premium'] as const).map((k) => (
          <td key={k} className="px-3 py-3">
            <input
              inputMode="numeric"
              value={d[k] ? fmt(Number(d[k])) : ''}
              onChange={(ev) => set(c.id, k, ev.target.value)}
              placeholder={`${fmt(inh[k])} (meros)`}
              className={cn(
                'h-10 w-40 px-3 rounded-xl border text-sm font-bold outline-none transition-all focus:border-black',
                d[k]
                  ? 'border-gray-200 bg-white'
                  : 'border-gray-100 bg-gray-50',
              )}
            />
          </td>
        ))}
        <td className="px-6 py-3 text-right whitespace-nowrap">
          <span className="text-[11px] font-bold text-gray-500">
            {n.BUDGET ?? 0} · {n.MID ?? 0} · {n.PREMIUM ?? 0}
          </span>
        </td>
      </tr>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link
          href={`/${locale}/categories`}
          className="w-11 h-11 rounded-2xl bg-white border border-gray-100 flex items-center justify-center hover:border-black transition-colors"
          aria-label="Kategoriyalarga qaytish"
        >
          <ArrowLeft size={18} />
        </Link>
        <div>
          <h1 className="text-2xl font-black uppercase tracking-tight">
            Narx toifalari
          </h1>
          <p className="text-xs text-gray-400 font-bold uppercase tracking-widest">
            Arzon · Standart · Premium — har kategoriya uchun chegara
          </p>
        </div>
      </div>

      <div className="flex gap-3 rounded-[24px] bg-blue-50 border border-blue-100 p-5 text-sm text-blue-800">
        <Info size={20} className="shrink-0" />
        <div className="space-y-1">
          <p>
            Mahsulot toifasi narxidan (chegirmasiz) avtomatik hisoblanadi.
            Futbolka va palto narxi har xil, shuning uchun chegara har bir
            kategoriyada alohida.
          </p>
          <p>
            Bo‘sh maydon — bo‘limdan meros oladi (bo‘limda ham bo‘sh bo‘lsa —{' '}
            {fmt(def.mid)} / {fmt(def.premium)}). Saqlangach hamma mahsulot
            toifasi qayta hisoblanadi. O‘ng ustun: sotuvdagi mahsulotlar — arzon
            · o‘rta · premium.
          </p>
        </div>
      </div>

      <div className="bg-white rounded-[32px] border border-gray-100 overflow-hidden shadow-sm">
        <div className="overflow-x-auto no-scrollbar">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="px-6 py-4 text-left text-[10px] uppercase tracking-[0.2em] font-black text-gray-400">
                  Kategoriya
                </th>
                <th className="px-3 py-4 text-left text-[10px] uppercase tracking-[0.2em] font-black text-gray-400">
                  Standart, so‘mdan
                </th>
                <th className="px-3 py-4 text-left text-[10px] uppercase tracking-[0.2em] font-black text-gray-400">
                  Premium, so‘mdan
                </th>
                <th className="px-6 py-4 text-right text-[10px] uppercase tracking-[0.2em] font-black text-gray-400">
                  Mahsulotlar
                </th>
              </tr>
            </thead>
            <tbody>
              {sections.map((s) => (
                <React.Fragment key={s.id}>
                  {Row({ c: s })}
                  {childrenOf(s.id).map((c) => (
                    <React.Fragment key={c.id}>
                      {Row({ c, child: true })}
                    </React.Fragment>
                  ))}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="sticky bottom-4 z-30 rounded-2xl border border-gray-100 bg-white/95 backdrop-blur shadow-2xl shadow-black/20 px-5 py-3 flex items-center justify-between gap-4">
        <p className="text-xs text-gray-500">
          {invalid.length
            ? `Xato: «${invalid[0]!.name}» — Standart chegarasi Premium dan kichik bo‘lsin`
            : changed.length
              ? `O‘zgargan: ${changed.length} ta kategoriya`
              : 'O‘zgarish yo‘q'}
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="ghost"
            disabled={!changed.length || save.isPending}
            onClick={() => setDraft(draftOf(data.categories))}
            className="h-11 px-5 rounded-2xl font-black uppercase tracking-widest text-[10px] cursor-pointer"
          >
            Bekor qilish
          </Button>
          <Button
            type="button"
            disabled={!changed.length || !!invalid.length || save.isPending}
            onClick={submit}
            className="h-11 px-6 rounded-2xl bg-black text-white font-black uppercase tracking-widest text-[10px] cursor-pointer"
          >
            {save.isPending ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              'Saqlash'
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
