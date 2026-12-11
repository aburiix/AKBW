'use client';

import React, { useState } from 'react';
import {
  Bell,
  Check,
  Copy,
  Loader2,
  RefreshCw,
  Send,
  Trash2,
  CheckCircle2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/shared/ui/button';
import { Skeleton } from '@/shared/ui/skeleton';
import { Card } from '@/features/profile/ui/forms';
import {
  useDisconnectTelegram,
  useMessenger,
  useResetMessenger,
} from '../lib/hooks';

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3 items-start">
      <span className="size-7 shrink-0 rounded-full bg-black text-white grid place-items-center text-xs font-black">
        {n}
      </span>
      <span className="text-sm text-gray-600 pt-1">{children}</span>
    </li>
  );
}

/**
 * «Xabarchi»: sotuvchi linkni HST botga yuboradi — bot uni taniydi va
 * yangi buyurtmalar haqida Telegram'ga xabar yuboradi.
 */
export default function XabarchiCard() {
  const { data, isLoading, isError, refetch } = useMessenger();
  const reset = useResetMessenger();
  const disconnect = useDisconnectTelegram();
  const [copied, setCopied] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmId, setConfirmId] = useState<number | null>(null);

  if (isLoading) return <Skeleton className="h-96 rounded-[32px]" />;
  if (isError || !data) {
    return (
      <div className="bg-white rounded-[32px] border border-gray-100 py-16 flex flex-col items-center gap-4">
        <p className="text-gray-400 font-black uppercase tracking-widest text-sm">
          Malumotni yuklab bölmadi
        </p>
        <Button
          variant="outline"
          onClick={() => void refetch()}
          className="rounded-2xl cursor-pointer"
        >
          Qayta uriniş
        </Button>
      </div>
    );
  }

  const link = data.link ?? data.code;
  const botName = data.bot.username ? `@${data.bot.username}` : 'Hamkor boti';
  const connected = data.connected;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      toast.success('Link nusxalandi');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Nusxalab bölmadi — linkni qölda belgilab oling');
    }
  };

  return (
    <div className="space-y-6">
      <Card
        icon={Send}
        title="Hamkor botini ulaş"
        hint="Yangi buyurtma tuşsa, xabar şu kabinetga va Telegram'ga keladi."
        done={connected.length > 0}
      >
        <ol className="space-y-3">
          <Step n={1}>Pastdagi linkni nusxalang.</Step>
          <Step n={2}>
            Telegram’da <b className="text-black">{botName}</b> ni oçib{' '}
            <b className="text-black">Start</b> ni bosing.
          </Step>
          <Step n={3}>
            Bot linkni söraydi — nusxalangan linkni yuboring. Bot sizni taniydi
            va ulanganini aytadi.
          </Step>
        </ol>

        <div className="flex flex-col sm:flex-row gap-2">
          <div
            className="flex-1 min-w-0 h-14 px-5 rounded-2xl bg-gray-50 border border-gray-100 flex items-center font-mono text-sm truncate select-all"
            title={link}
          >
            {link}
          </div>
          <Button
            onClick={() => void copy()}
            className="h-14 px-6 rounded-2xl bg-black hover:bg-gray-800 text-white font-black uppercase tracking-widest text-[11px] cursor-pointer"
          >
            {copied ? <Check size={16} /> : <Copy size={16} />}
            {copied ? 'Nusxalandi' : 'Nusxalaş'}
          </Button>
        </div>

        {data.link && (
          <a
            href={data.link}
            target="_blank"
            rel="noopener noreferrer"
            className="h-14 w-full rounded-2xl bg-[#229ED9] hover:bg-[#1c8cc2] text-white font-black uppercase tracking-widest text-[11px] inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Send size={16} />
            Telegram’da oçiş
          </a>
        )}
        <p className="text-xs text-gray-400">
          «Telegram’da oçiş» tugmasi botni linki bilan oçadi — Start bosilsa
          darhol ulanadi.
        </p>
      </Card>

      <Card
        icon={Bell}
        title="Ulangan Telegram'lar"
        hint="Har biriga yangi buyurtma xabari boradi. Bir neçta akkaunt ulaş mumkin."
      >
        {connected.length === 0 ? (
          <p className="text-sm text-gray-400">
            Hali hech kim ulanmagan. Ulangandan keyin şu yerda körinadi (sahifa
            özi yangilanadi).
          </p>
        ) : (
          <ul className="space-y-2">
            {connected.map((c) => (
              <li
                key={c.id}
                className="flex items-center gap-3 p-3 rounded-2xl bg-gray-50"
              >
                <CheckCircle2 size={18} className="text-green-600 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold truncate">{c.name}</p>
                  <p className="text-xs text-gray-400 truncate">
                    {c.username ? `@${c.username} · ` : ''}
                    {new Date(c.connected_at).toLocaleDateString('ru-RU')} dan
                  </p>
                </div>
                {confirmId === c.id ? (
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      onClick={() => setConfirmId(null)}
                      className="h-9 rounded-xl text-xs cursor-pointer"
                    >
                      Yöq
                    </Button>
                    <Button
                      disabled={disconnect.isPending}
                      onClick={() =>
                        disconnect.mutate(c.id, {
                          onSettled: () => setConfirmId(null),
                        })
                      }
                      className="h-9 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs cursor-pointer"
                    >
                      {disconnect.isPending && (
                        <Loader2 size={14} className="animate-spin" />
                      )}
                      Uziş
                    </Button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmId(c.id)}
                    className="size-9 rounded-xl grid place-items-center text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                    aria-label="Telegram'ni uziş"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card
        icon={RefreshCw}
        title="Yangi link"
        hint="Link begona odamga tuşib qolsa, yangisini yarating — eskisi işlamay qoladi. Ulanganlar uzilmaydi."
      >
        {confirmReset ? (
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <p className="flex-1 text-sm font-bold">
              Eski link işlamay qoladi. Davom etasizmi?
            </p>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                onClick={() => setConfirmReset(false)}
                className="h-11 rounded-2xl cursor-pointer"
              >
                Bekor qiliş
              </Button>
              <Button
                disabled={reset.isPending}
                onClick={() =>
                  reset.mutate(undefined, {
                    onSettled: () => setConfirmReset(false),
                  })
                }
                className="h-11 rounded-2xl bg-black hover:bg-gray-800 text-white cursor-pointer"
              >
                {reset.isPending && (
                  <Loader2 size={14} className="animate-spin" />
                )}
                Yangi link
              </Button>
            </div>
          </div>
        ) : (
          <Button
            variant="outline"
            onClick={() => setConfirmReset(true)}
            className="h-12 rounded-2xl cursor-pointer"
          >
            <RefreshCw size={16} />
            Yangi link yaratiş
          </Button>
        )}
      </Card>
    </div>
  );
}
