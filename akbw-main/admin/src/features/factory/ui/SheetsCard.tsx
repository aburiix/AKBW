'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, RefreshCw, Sheet, Unlink } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { adminMeRequest } from '@/shared/config/api/admin/admin.request';
import {
  ownerSheetsSave,
  ownerSheetsStatus,
  ownerSheetsSync,
} from '@/shared/config/api/owner/owner.request';
import { extractError } from '@/shared/lib/extractError';

/**
 * Faqat loyiha egasiga: hamkorlar jadvali Google Sheets ga jonli yoziladi.
 * Pasport jadvalga niqoblangan holda ketadi (töliq — faqat Excel da).
 */
export default function SheetsCard() {
  const [isOwner, setIsOwner] = useState(false);
  const [connected, setConnected] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () =>
    ownerSheetsStatus()
      .then((s) => {
        setConnected(s.connected);
        setHint(s.hint);
      })
      .catch(() => {});

  useEffect(() => {
    adminMeRequest()
      .then((r) => {
        if (r?.admin?.is_owner) {
          setIsOwner(true);
          load();
        }
      })
      .catch(() => {});
  }, []);

  if (!isOwner) return null;

  const run = async (fn: () => Promise<{ message: string }>) => {
    setBusy(true);
    try {
      toast.success((await fn()).message);
      setUrl('');
      await load();
    } catch (e) {
      toast.error(extractError(e) || 'Bölmadi');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-white rounded-[24px] border border-gray-100 shadow-sm p-5 flex flex-col lg:flex-row gap-4 lg:items-center">
      <div className="flex items-center gap-3 shrink-0">
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center ${connected ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-500'}`}
        >
          <Sheet size={18} />
        </div>
        <div>
          <div className="text-xs font-black uppercase tracking-widest">
            Google Sheets
          </div>
          <div className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">
            {connected
              ? `Ulangan · jonli yangilanadi ${hint ?? ''}`
              : 'Ulanmagan'}
          </div>
        </div>
      </div>

      {connected ? (
        <div className="flex gap-2 lg:ml-auto">
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => run(ownerSheetsSync)}
            className="rounded-xl h-10 text-[10px] font-black uppercase tracking-widest gap-2 cursor-pointer"
          >
            {busy ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <RefreshCw size={14} />
            )}
            Hammasini qayta yuborish
          </Button>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => {
              if (
                confirm(
                  "Google Sheets ni uzasizmi? Jadvaldagi ma'lumot qoladi, yangilari tuşmaydi.",
                )
              )
                run(() => ownerSheetsSave(''));
            }}
            className="rounded-xl h-10 text-[10px] font-black uppercase tracking-widest gap-2 cursor-pointer"
          >
            <Unlink size={14} /> Uzish
          </Button>
        </div>
      ) : (
        <div className="flex gap-2 flex-1">
          <Input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://script.google.com/macros/s/…/exec"
            className="h-10 rounded-xl text-xs"
            autoComplete="off"
          />
          <Button
            disabled={busy || !url.trim()}
            onClick={() => run(() => ownerSheetsSave(url.trim()))}
            className="rounded-xl h-10 px-5 bg-black text-white text-[10px] font-black uppercase tracking-widest gap-2 cursor-pointer"
          >
            {busy && <Loader2 size={14} className="animate-spin" />}
            Ulaş
          </Button>
        </div>
      )}
    </div>
  );
}
