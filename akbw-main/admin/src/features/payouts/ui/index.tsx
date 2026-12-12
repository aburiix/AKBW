'use client';

import React, { useMemo, useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  Copy,
  Loader2,
  Search,
  Trash2,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from '@/shared/ui/sheet';
import Loading from '@/widgets/loading/ui';
import { cn } from '@/shared/lib/utils';
import type { PayoutSummaryRow } from '@/shared/config/api/factory/payout.requests';
import {
  useCreatePayout,
  useDeletePayout,
  useFactoryPayouts,
  usePayoutSummary,
} from '../lib/hooks';

const som = (n: number) =>
  `${Math.round(n).toLocaleString('ru-RU').replace(/,/g, ' ')} söm`;
const fmtDate = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString('ru-RU', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      })
    : '—';
const todayInput = () =>
  new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10);

type Tab = 'debt' | 'all';

function Total({
  title,
  value,
  dark,
}: {
  title: string;
  value: number;
  dark?: boolean;
}) {
  return (
    <div
      className={cn(
        'rounded-[28px] p-6 border',
        dark ? 'bg-black text-white border-black' : 'bg-white border-gray-100',
      )}
    >
      <p
        className={cn(
          'text-[10px] font-black uppercase tracking-widest',
          dark ? 'text-white/50' : 'text-gray-400',
        )}
      >
        {title}
      </p>
      <p className="text-2xl font-black mt-2 whitespace-nowrap">{som(value)}</p>
    </div>
  );
}

/** Bitta brend: rekvizitlar, to'lov kiritish, tarix */
function PayoutSheet({
  id,
  onClose,
}: {
  id: number | null;
  onClose: () => void;
}) {
  const { data, isLoading } = useFactoryPayouts(id);
  const create = useCreatePayout();
  const del = useDeletePayout();
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(todayInput());
  const [confirmDel, setConfirmDel] = useState<number | null>(null);

  const debt = data?.balance.debt ?? 0;
  const num = Number(amount.replace(/\s/g, ''));
  const invalid = !num || num <= 0 || num > debt;

  const copy = (v: string | null) => {
    if (!v) return;
    void navigator.clipboard
      .writeText(v)
      .then(() => toast.success('Nusxalandi'));
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || invalid) return;
    create.mutate(
      { id, amount: num, note: note.trim() || undefined, paid_at: date },
      {
        onSuccess: () => {
          setAmount('');
          setNote('');
        },
      },
    );
  };

  return (
    <Sheet open={!!id} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto bg-white p-0">
        {isLoading || !data ? (
          <div className="p-20 flex justify-center">
            <Loading />
          </div>
        ) : (
          <div className="p-6 space-y-6">
            <div>
              <SheetTitle className="text-xl font-black uppercase tracking-tight">
                {data.factory.name}
              </SheetTitle>
              <SheetDescription className="text-xs text-gray-400 font-bold">
                {data.factory.phone}
              </SheetDescription>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-2xl bg-black text-white p-4 col-span-3">
                <p className="text-[10px] font-black uppercase tracking-widest text-white/50">
                  AKBW qarzi (brend balansi)
                </p>
                <p className="text-3xl font-black mt-1">{som(debt)}</p>
              </div>
              <div className="rounded-2xl bg-gray-50 p-4 col-span-3 sm:col-span-1">
                <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                  Sotuv
                </p>
                <p className="text-sm font-black mt-1">
                  {som(data.balance.earned)}
                </p>
              </div>
              <div className="rounded-2xl bg-gray-50 p-4 col-span-3 sm:col-span-1">
                <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                  Komissiya {data.balance.commission_percent}%
                </p>
                <p className="text-sm font-black mt-1">
                  −{som(data.balance.commission)}
                </p>
              </div>
              <div className="rounded-2xl bg-gray-50 p-4 col-span-3 sm:col-span-1">
                <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                  Tölab berilgan
                </p>
                <p className="text-sm font-black mt-1">
                  {som(data.balance.paid)}
                </p>
              </div>
            </div>

            {/* Rekvizitlar */}
            <div className="rounded-2xl border border-gray-100 p-4 space-y-2">
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                Bank rekvizitlari
              </p>
              {data.factory.bank_account ? (
                (
                  [
                    ['Bank', data.factory.bank_name],
                    ['Hisob raqam', data.factory.bank_account],
                    ['MFO', data.factory.bank_mfo],
                    ['INN', data.factory.bank_inn],
                  ] as const
                ).map(([l, v]) => (
                  <div key={l} className="flex items-center gap-2 text-sm">
                    <span className="w-24 text-gray-400 text-xs">{l}</span>
                    <span className="flex-1 font-bold font-mono break-all">
                      {v || '—'}
                    </span>
                    {v && (
                      <button
                        type="button"
                        onClick={() => copy(v)}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-black hover:bg-gray-50 cursor-pointer"
                        aria-label={`${l} nusxalaş`}
                      >
                        <Copy size={14} />
                      </button>
                    )}
                  </div>
                ))
              ) : (
                <p className="text-sm text-amber-600">
                  Brend bank rekvizitlarini kiritmagan.
                </p>
              )}
            </div>

            {/* To'lov kiritish */}
            <form
              onSubmit={submit}
              className="rounded-2xl border border-gray-100 p-4 space-y-3"
            >
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                Tölov kiritiş
              </p>
              {debt <= 0 ? (
                <p className="text-sm text-green-600 font-bold flex items-center gap-2">
                  <CheckCircle2 size={16} /> Qarz yöq — hammasi tölangan
                </p>
              ) : (
                <>
                  <div className="flex gap-2">
                    <Input
                      inputMode="numeric"
                      placeholder="Summa, söm"
                      value={amount}
                      onChange={(e) =>
                        setAmount(e.target.value.replace(/[^\d\s]/g, ''))
                      }
                      className="h-12 rounded-xl"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setAmount(String(debt))}
                      className="h-12 rounded-xl cursor-pointer whitespace-nowrap"
                    >
                      Töliq
                    </Button>
                  </div>
                  {num > debt && (
                    <p className="text-xs text-red-500">
                      Summa qarzdan ({som(debt)}) katta bölmasligi kerak
                    </p>
                  )}
                  <div className="flex gap-2">
                    <Input
                      type="date"
                      value={date}
                      max={todayInput()}
                      onChange={(e) => setDate(e.target.value)}
                      className="h-12 rounded-xl w-44"
                    />
                    <Input
                      placeholder="Izoh: usul, hujjat raqami"
                      value={note}
                      maxLength={300}
                      onChange={(e) => setNote(e.target.value)}
                      className="h-12 rounded-xl"
                    />
                  </div>
                  <Button
                    type="submit"
                    disabled={invalid || create.isPending}
                    className="w-full h-12 rounded-xl bg-black text-white font-black uppercase tracking-widest text-[11px] cursor-pointer"
                  >
                    {create.isPending && (
                      <Loader2 size={16} className="animate-spin" />
                    )}
                    {num > 0 && !invalid
                      ? `${som(num)} tölandi deb saqlaş`
                      : 'Tölandi deb saqlaş'}
                  </Button>
                  <p className="text-[11px] text-gray-400">
                    Pulni bankda ötkazgandan keyin kiriting. Brendga kabinet va
                    Hamkor boti orqali xabar boradi.
                  </p>
                </>
              )}
            </form>

            {/* Tarix */}
            <div className="space-y-2">
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                Tölovlar tarixi · {data.payouts.length} ta
              </p>
              {data.payouts.length === 0 ? (
                <p className="text-sm text-gray-400">Hali tölov qilinmagan</p>
              ) : (
                <ul className="space-y-2">
                  {data.payouts.map((p) => (
                    <li
                      key={p.id}
                      className="flex items-center gap-3 p-3 rounded-2xl bg-gray-50"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-black">{som(p.amount)}</p>
                        <p className="text-xs text-gray-400 truncate">
                          {fmtDate(p.paid_at)}
                          {p.note ? ` · ${p.note}` : ''}
                          {p.admin_name ? ` · ${p.admin_name}` : ''}
                        </p>
                      </div>
                      {confirmDel === p.id ? (
                        <div className="flex gap-1">
                          <Button
                            variant="ghost"
                            onClick={() => setConfirmDel(null)}
                            className="h-8 rounded-lg text-xs cursor-pointer"
                          >
                            Yöq
                          </Button>
                          <Button
                            disabled={del.isPending}
                            onClick={() =>
                              del.mutate(p.id, {
                                onSettled: () => setConfirmDel(null),
                              })
                            }
                            className="h-8 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs cursor-pointer"
                          >
                            Öçiriş
                          </Button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDel(p.id)}
                          title="Xato kiritilgan bölsa öçiriş (qarz qaytib oşadi)"
                          className="p-2 rounded-lg text-gray-300 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                          aria-label="Tölovni öçiriş"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

/** Admin: sotuvçilarga tölov — AKBW kimga qancha qarz */
export default function Payouts() {
  const { data, isLoading } = usePayoutSummary();
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<Tab>('debt');
  const [openId, setOpenId] = useState<number | null>(null);

  const rows = useMemo(() => {
    const list: PayoutSummaryRow[] = data?.data ?? [];
    return list
      .filter((f) => (tab === 'debt' ? f.debt > 0 : f.earned > 0 || f.paid > 0))
      .filter(
        (f) =>
          f.name.toLowerCase().includes(q.toLowerCase()) || f.phone.includes(q),
      );
  }, [data, q, tab]);

  if (isLoading)
    return (
      <div className="flex items-center justify-center p-20">
        <Loading />
      </div>
    );

  const totals = data?.totals ?? {
    earned: 0,
    commission: 0,
    net: 0,
    paid: 0,
    debt: 0,
  };
  const debtCount = (data?.data ?? []).filter((f) => f.debt > 0).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black uppercase tracking-tight">
          Sotuvçilarga tölov
        </h1>
        <p className="text-xs text-gray-400 font-bold uppercase tracking-widest">
          AKBW qarzi = yetkazilgan sotuv (narx × soni) − komissiya − tölab
          berilgan
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <Total
          dark
          title={`Jami qarz · ${debtCount} ta brend`}
          value={totals.debt}
        />
        <Total title="Jami yetkazilgan sotuv" value={totals.earned} />
        <Total title="AKBW komissiyasi" value={totals.commission} />
        <Total title="Jami tölab berilgan" value={totals.paid} />
      </div>

      <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
        <div className="inline-flex p-1 rounded-2xl bg-white border border-gray-100">
          {(
            [
              ['debt', `Qarzdorlik (${debtCount})`],
              ['all', 'Hammasi'],
            ] as const
          ).map(([k, l]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={cn(
                'h-10 px-4 rounded-xl text-[11px] font-black uppercase tracking-widest cursor-pointer',
                tab === k
                  ? 'bg-black text-white'
                  : 'text-gray-400 hover:text-black',
              )}
            >
              {l}
            </button>
          ))}
        </div>
        <div className="relative sm:w-72">
          <Search
            size={16}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
          />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Brend yoki telefon"
            className="h-11 pl-11 rounded-2xl"
          />
        </div>
      </div>

      <div className="bg-white rounded-[28px] border border-gray-100 overflow-hidden">
        {rows.length === 0 ? (
          <p className="p-12 text-center text-sm text-gray-400">
            {tab === 'debt'
              ? 'Hozir hech bir brendga qarz yöq'
              : 'Hali sotuv yöq'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[10px] font-black uppercase tracking-widest text-gray-400 text-left">
                  <th className="px-5 py-4">Brend</th>
                  <th className="px-5 py-4 text-right">Sotuv</th>
                  <th className="px-5 py-4 text-right">Komissiya</th>
                  <th className="px-5 py-4 text-right">Tölangan</th>
                  <th className="px-5 py-4 text-right">Qarz</th>
                  <th className="px-5 py-4">Oxirgi tölov</th>
                  <th className="px-5 py-4" />
                </tr>
              </thead>
              <tbody>
                {rows.map((f) => (
                  <tr
                    key={f.id}
                    onClick={() => setOpenId(f.id)}
                    className="border-t border-gray-50 hover:bg-gray-50 cursor-pointer"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="size-9 rounded-full bg-gray-100 overflow-hidden grid place-items-center shrink-0 text-xs font-black">
                          {f.logo ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={f.logo}
                              alt=""
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            f.name[0]?.toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold truncate">{f.name}</p>
                          <p className="text-xs text-gray-400">
                            {f.bank_account
                              ? f.bank_name || 'Bank'
                              : 'Rekvizit yöq'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      {som(f.earned)}
                    </td>
                    <td className="px-5 py-4 text-right whitespace-nowrap text-gray-500">
                      {som(f.commission)}{' '}
                      <span className="text-xs text-gray-400">
                        {f.commission_percent}%
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right whitespace-nowrap text-gray-500">
                      {som(f.paid)}
                    </td>
                    <td
                      className={cn(
                        'px-5 py-4 text-right whitespace-nowrap font-black',
                        f.debt > 0 ? 'text-black' : 'text-green-600',
                      )}
                    >
                      {f.debt > 0 ? som(f.debt) : 'Tölangan'}
                    </td>
                    <td className="px-5 py-4 text-gray-400 whitespace-nowrap">
                      {fmtDate(f.last_payout_at)}
                    </td>
                    <td className="px-5 py-4 text-right">
                      {f.debt > 0 ? (
                        <span className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-black text-white text-[10px] font-black uppercase tracking-widest">
                          <Banknote size={14} /> Tölaş
                        </span>
                      ) : (
                        <Wallet size={16} className="text-gray-300 inline" />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <PayoutSheet id={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}
