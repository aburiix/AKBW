'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Brain,
  Inbox,
  Phone,
  Ruler,
  Search,
  Send,
  Settings2,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/shared/lib/utils';
import { Input } from '@/shared/ui/input';
import { extractError } from '@/shared/lib/extractError';
import { Link } from '@/shared/config/i18n/navigation';
import {
  getChat,
  getChats,
  sendChatMessage,
  updateChat,
  type ChatFilter,
  type ChatStatus,
  type IChatMessage,
} from '@/shared/config/api/assistant/assistant.request';
import AiLimitCard from '@/features/ai-chats/ui/AiLimitCard';

const time = (d: string) =>
  new Date(d).toLocaleString('uz-UZ', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
const sum = (n: number) =>
  `${Math.round(n).toLocaleString('ru-RU').replace(/,/g, ' ')} söm`;

const FILTERS: [ChatFilter, string][] = [
  ['ALL', 'Hammasi'],
  ['WAITING', 'Operator kutmoqda'],
  ['OPERATOR', 'Operator olib bormoqda'],
  ['AI', 'AI javob bermoqda'],
  ['PRODUCT', 'Mahsulot savoli'],
  ['CLOSED', 'Yopilgan'],
];
const STATUS: Record<ChatStatus, { label: string; cls: string }> = {
  WAITING: {
    label: 'Operator kutmoqda',
    cls: 'bg-red-50 text-red-600 border-red-200',
  },
  OPERATOR: {
    label: 'Operator',
    cls: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  AI: {
    label: 'AI javob bermoqda',
    cls: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  CLOSED: {
    label: 'Yopilgan',
    cls: 'bg-green-50 text-green-700 border-green-200',
  },
};
const QUICK = [
  'Assalomu alaykum! AKBW operatori. Hozir körib çiqaman.',
  'Yetkaziş 5–15 kun, BTS orqali.',
  'Rahmat! Yana savol bölsa — şu yerda yozing.',
];

function Bubble({ m }: { m: IChatMessage }) {
  if (m.role === 'system')
    return (
      <div className="self-center text-[11px] font-bold text-gray-500 border border-dashed border-gray-200 rounded-full px-3 py-1">
        {m.ui.text} · {time(m.createdAt)}
      </div>
    );
  const mine = m.role === 'operator';
  const ai = m.role === 'assistant';
  return (
    <div
      className={cn(
        'max-w-[78%] space-y-1.5',
        mine || ai ? 'self-end items-end' : 'self-start',
      )}
    >
      <div
        className={cn(
          'text-[10px] font-black uppercase tracking-widest flex items-center gap-1',
          mine || ai ? 'justify-end' : '',
          'text-gray-400',
        )}
      >
        {ai ? (
          <>
            <Sparkles size={11} /> AKBW AI
          </>
        ) : mine ? (
          <>Operator · {m.ui.admin}</>
        ) : (
          'Mijoz'
        )}
        <span className="font-bold normal-case tracking-normal">
          · {time(m.createdAt)}
        </span>
      </div>
      {m.ui.product && (
        <Link
          href={`/products?view=${m.ui.product.id}&q=${encodeURIComponent(m.ui.product.name)}`}
          className="flex gap-3 items-center p-2 pr-4 rounded-2xl border border-gray-200 bg-white hover:border-gray-400"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {m.ui.product.image && (
            <img
              src={m.ui.product.image}
              alt=""
              className="w-12 h-14 rounded-xl object-cover"
            />
          )}
          <div>
            <div className="text-[9px] font-black uppercase tracking-widest text-gray-400">
              Mahsulot · {m.ui.product.brand}
            </div>
            <div className="text-sm font-bold">{m.ui.product.name}</div>
            <div className="text-xs text-gray-500">
              {sum(m.ui.product.price)}
            </div>
          </div>
        </Link>
      )}
      {m.ui.text && (
        <div
          className={cn(
            'px-4 py-2.5 rounded-2xl text-sm whitespace-pre-line',
            mine && 'bg-black text-white rounded-br-md',
            ai &&
              'bg-amber-50/70 text-gray-700 border border-amber-100 rounded-br-md',
            !mine && !ai && 'bg-gray-100 text-gray-900 rounded-bl-md',
          )}
        >
          {m.ui.text}
        </div>
      )}
      {!!m.ui.cards?.length && (
        <div className="flex gap-2 flex-wrap justify-end">
          {m.ui.cards.map((c) => (
            <div key={c.id} className="w-24 text-[11px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {c.image && (
                <img
                  src={c.image}
                  alt=""
                  className="w-24 h-28 rounded-xl object-cover"
                />
              )}
              <div className="font-bold truncate mt-1">{c.name}</div>
              <div className="text-gray-500">{sum(c.price)}</div>
            </div>
          ))}
        </div>
      )}
      {m.ui.size && (
        <div className="inline-flex items-center gap-2 text-xs border border-gray-200 rounded-xl px-3 py-2">
          <Ruler size={14} className="text-gray-400" /> Ölçam:{' '}
          <b>{m.ui.size.size}</b>
          {m.ui.size.product_name ? ` · ${m.ui.size.product_name}` : ''}
        </div>
      )}
    </div>
  );
}

/**
 * Admin → Chatlar: «Yordam», «Mahsulot sörovi» va «AI suhbatlar» bitta joyda.
 * Avval AI javob beradi; mijoz çaqirsa yoki AI bilmasa — «Operator kutmoqda».
 * Operator yozsa AI avtomatik töxtaydi. Röyxat 10 s, oçiq suhbat 5 s da yangilanadi.
 */
export default function Chats() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<ChatFilter>('ALL');
  const [selected, setSelected] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const feedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const { data: list, isLoading } = useQuery({
    queryKey: ['admin-chats', q, filter],
    queryFn: () => getChats({ q: q || undefined, status: filter }),
    refetchInterval: 10000,
  });
  const rows = useMemo(() => list?.data ?? [], [list]);
  const activeId = selected ?? rows[0]?.id ?? null;

  const { data: detail } = useQuery({
    queryKey: ['admin-chat', activeId],
    queryFn: () => getChat(activeId!),
    enabled: !!activeId,
    refetchInterval: 5000,
  });
  const messages = detail?.messages ?? [];
  const lastId = messages[messages.length - 1]?.id;
  useEffect(() => {
    feedRef.current?.scrollTo({ top: feedRef.current.scrollHeight });
  }, [activeId, lastId]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['admin-chat', activeId] });
    qc.invalidateQueries({ queryKey: ['admin-chats'] });
    qc.invalidateQueries({ queryKey: ['admin-chat-counts'] });
  };
  const onErr = (e: unknown) =>
    toast.error(extractError(e) || 'Xatolik yuz berdi');
  const send = useMutation({
    mutationFn: (t: string) => sendChatMessage(activeId!, t),
    onSuccess: () => {
      setText('');
      refresh();
    },
    onError: onErr,
  });
  const update = useMutation({
    mutationFn: (body: { ai_enabled?: boolean; status?: 'CLOSED' }) =>
      updateChat(activeId!, body),
    onSuccess: refresh,
    onError: onErr,
  });

  const counts = list?.counts;
  const t = detail?.thread;
  const st = t ? STATUS[t.status] : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black uppercase tracking-tight">
            Chatlar
          </h1>
          <p className="text-xs text-gray-400 font-bold uppercase tracking-widest">
            Mijozlar bilan bitta chat · avval AI, kerak bölsa operator
          </p>
        </div>
        <button
          onClick={() => setShowSettings((v) => !v)}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-2xl border border-gray-200 text-[11px] font-black uppercase tracking-widest hover:border-gray-400"
        >
          <Settings2 size={15} /> AI sozlamalari
        </button>
      </div>
      {showSettings && <AiLimitCard />}

      <div className="flex flex-wrap gap-2">
        {FILTERS.map(([k, label]) => (
          <button
            key={k}
            onClick={() => {
              setFilter(k);
              setSelected(null);
            }}
            className={cn(
              'h-9 px-4 rounded-full border text-xs font-bold transition inline-flex items-center gap-2',
              filter === k
                ? 'bg-black text-white border-black'
                : 'border-gray-200 text-gray-600 hover:border-gray-400',
            )}
          >
            {label}
            {counts && (
              <span
                className={cn(
                  'font-black',
                  k === 'WAITING' &&
                    counts.WAITING > 0 &&
                    filter !== k &&
                    'text-red-600',
                )}
              >
                {counts[k] ?? 0}
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="flex h-[calc(100vh-250px)] min-h-[520px] bg-white rounded-[32px] border border-gray-100 overflow-hidden shadow-sm">
        {/* Röyxat */}
        <div className="w-[360px] shrink-0 border-r border-gray-100 flex flex-col">
          <div className="p-4 border-b border-gray-50">
            <div className="relative">
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                size={18}
              />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Ism, telefon yoki mavzu"
                className="pl-10 h-11 rounded-2xl"
              />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto">
            {isLoading && (
              <p className="p-6 text-sm text-gray-400 font-bold">
                Yuklanmoqda…
              </p>
            )}
            {!isLoading && rows.length === 0 && (
              <div className="p-10 text-center">
                <Inbox size={40} className="mx-auto text-gray-200 mb-3" />
                <p className="text-sm text-gray-400 font-bold">Suhbat yöq</p>
              </div>
            )}
            {rows.map((r) => {
              const s = STATUS[r.status];
              return (
                <button
                  key={r.id}
                  onClick={() => setSelected(r.id)}
                  className={cn(
                    'w-full text-left px-4 py-3 border-b border-gray-50 flex gap-3 hover:bg-gray-50/70',
                    activeId === r.id && 'bg-gray-50',
                  )}
                >
                  <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center shrink-0 font-black text-gray-500">
                    {(r.user.name || '#')[0]?.toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between gap-2">
                      <span
                        className={cn(
                          'text-sm truncate',
                          r.unread ? 'font-black' : 'font-bold',
                        )}
                      >
                        {[r.user.name, r.user.lastName]
                          .filter(Boolean)
                          .join(' ') || r.user.phone}
                      </span>
                      <span className="text-[10px] text-gray-400 shrink-0">
                        {r.last ? time(r.last.createdAt) : ''}
                      </span>
                    </div>
                    <div
                      className={cn(
                        'text-xs truncate',
                        r.unread ? 'text-gray-900' : 'text-gray-500',
                      )}
                    >
                      {r.last
                        ? `${r.last.role === 'assistant' ? 'AI: ' : r.last.role === 'operator' ? 'Siz: ' : ''}${r.last.text}`
                        : r.title}
                    </div>
                    <div className="flex gap-1 mt-1.5 flex-wrap">
                      <span
                        className={cn(
                          'text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded border',
                          s.cls,
                        )}
                      >
                        {s.label}
                      </span>
                      {r.product_id && (
                        <span className="text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded border border-gray-200 text-gray-500">
                          Mahsulot
                        </span>
                      )}
                      <span className="text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 text-gray-400">
                        {r.source === 'app' ? 'ilova' : 'sayt'}
                      </span>
                    </div>
                  </div>
                  {r.unread && (
                    <span className="w-2 h-2 rounded-full bg-red-500 mt-2 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Suhbat */}
        <div className="flex-1 flex flex-col min-w-0">
          {!t ? (
            <div className="flex-1 flex items-center justify-center text-gray-400 font-bold text-sm">
              {activeId ? 'Yuklanmoqda…' : 'Suhbatni tanlang'}
            </div>
          ) : (
            <>
              <div className="px-6 py-4 border-b border-gray-100 flex flex-wrap items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-gray-100 flex items-center justify-center">
                  <User size={20} className="text-gray-500" />
                </div>
                <div className="min-w-0">
                  <div className="font-black">
                    {[t.user.name, t.user.lastName].filter(Boolean).join(' ') ||
                      'Mijoz'}
                  </div>
                  <div className="text-xs text-gray-500 flex items-center gap-2 flex-wrap">
                    <Phone size={11} /> {t.user.phone}
                    {t.user._count && (
                      <span>· {t.user._count.orders} ta buyurtma</span>
                    )}
                    <span>· {t.source === 'app' ? 'ilova' : 'sayt'}</span>
                  </div>
                </div>
                {st && (
                  <span
                    className={cn(
                      'text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded border',
                      st.cls,
                    )}
                  >
                    {st.label}
                  </span>
                )}
                <div className="ml-auto flex gap-2">
                  <Link
                    href={`/users?q=${encodeURIComponent(t.user.phone)}`}
                    className="h-9 px-4 rounded-xl border border-gray-200 text-[11px] font-black uppercase tracking-widest inline-flex items-center hover:border-gray-400"
                  >
                    Profil
                  </Link>
                  {t.status !== 'CLOSED' && (
                    <button
                      onClick={() => update.mutate({ status: 'CLOSED' })}
                      className="h-9 px-4 rounded-xl border border-gray-200 text-[11px] font-black uppercase tracking-widest inline-flex items-center gap-1 hover:border-gray-400"
                    >
                      <X size={14} /> Yopiş
                    </button>
                  )}
                </div>
              </div>

              <div
                ref={feedRef}
                className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-3 bg-gray-50/40"
              >
                {messages.map((m) => (
                  <Bubble key={m.id} m={m} />
                ))}
                {!!detail?.memories?.length && (
                  <div className="self-center mt-2 text-[11px] text-gray-400 flex items-center gap-1">
                    <Brain size={12} /> AI eslab qolgan:{' '}
                    {detail.memories.map((x) => x.fact).join(' · ')}
                  </div>
                )}
              </div>

              <div className="px-4 pt-3 flex gap-2 flex-wrap">
                {QUICK.map((qk) => (
                  <button
                    key={qk}
                    onClick={() => setText(qk)}
                    className="h-8 px-3 rounded-full border border-gray-200 text-xs text-gray-600 hover:border-gray-400"
                  >
                    {qk.length > 34 ? qk.slice(0, 34) + '…' : qk}
                  </button>
                ))}
              </div>
              <div className="px-4 py-2 flex items-center gap-3 text-xs text-gray-500">
                <button
                  onClick={() => update.mutate({ ai_enabled: !t.ai_enabled })}
                  className="inline-flex items-center gap-2"
                  title="AI javob berişini yoqiş / öçiriş"
                >
                  <span
                    className={cn(
                      'w-9 h-5 rounded-full relative transition',
                      t.ai_enabled ? 'bg-black' : 'bg-gray-200',
                    )}
                  >
                    <span
                      className={cn(
                        'absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all',
                        t.ai_enabled ? 'left-[18px]' : 'left-0.5',
                      )}
                    />
                  </span>
                  AI javob bersin
                </button>
                <span className="ml-auto">
                  Siz yozsangiz AI avtomatik töxtaydi
                </span>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (text.trim() && !send.isPending) send.mutate(text.trim());
                }}
                className="px-4 pb-4 flex gap-2"
              >
                <Input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Mijozga javob yozing…"
                  className="h-12 rounded-2xl flex-1"
                />
                <button
                  type="submit"
                  disabled={!text.trim() || send.isPending}
                  className="h-12 w-12 rounded-2xl bg-black text-white flex items-center justify-center disabled:opacity-40"
                  aria-label="Yuboriş"
                >
                  <Send size={18} />
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
