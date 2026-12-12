'use client';

import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Gauge } from 'lucide-react';
import { toast } from 'sonner';
import { Input } from '@/shared/ui/input';
import {
  getAiSettings,
  setAiSettings,
} from '@/shared/config/api/assistant/assistant.request';

// Taxminiy narx bitta AI javobi uchun ($): Haiku ~0.0015, Sonnet ~0.01, Opus ~0.02
const pricePerReply = (model: string) =>
  model.includes('haiku') ? 0.0015 : model.includes('sonnet') ? 0.01 : 0.02;

/** AKBW AI: bir mijozga kunlik xabar limiti + sarf (bugun / shu oy) */
export default function AiLimitCard() {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ['admin-ai-settings'],
    queryFn: getAiSettings,
    refetchInterval: 60000,
  });
  const [value, setValue] = useState('');

  useEffect(() => {
    if (data) setValue(String(data.dailyLimit));
  }, [data?.dailyLimit]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = useMutation({
    mutationFn: (n: number) => setAiSettings({ dailyLimit: n }),
    onSuccess: (r) => {
      toast.success(`Kunlik limit: ${r.dailyLimit} ta xabar`);
      qc.invalidateQueries({ queryKey: ['admin-ai-settings'] });
    },
    onError: (e: { response?: { data?: { message?: string } } }) =>
      toast.error(e?.response?.data?.message || "Saqlab bo'lmadi"),
  });

  if (!data) return null;
  const n = Number(value);
  const valid =
    value !== '' && Number.isInteger(n) && n >= 0 && n <= data.maxDailyLimit;
  const changed = valid && n !== data.dailyLimit;
  const cost = (data.replies.month * pricePerReply(data.model)).toFixed(2);

  return (
    <div className="mt-4 rounded-2xl bg-gray-50 p-4">
      <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-wide text-gray-500 mb-2">
        <Gauge size={14} /> Kunlik limit (bir mijozga)
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (changed) save.mutate(n);
        }}
      >
        <Input
          type="number"
          min={0}
          max={data.maxDailyLimit}
          step={1}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="rounded-xl bg-white border-none w-24"
          aria-label="Kunlik xabar limiti"
        />
        <span className="self-center text-sm font-bold text-gray-500">
          ta xabar
        </span>
        <button
          type="submit"
          disabled={!changed || save.isPending}
          className="ml-auto rounded-xl bg-black px-4 text-sm font-bold text-white disabled:opacity-30 cursor-pointer disabled:cursor-default"
        >
          {save.isPending ? '...' : 'Saqlash'}
        </button>
      </form>
      <p className="mt-2 text-[11px] font-bold text-gray-400">
        {n === 0 && valid ? "0 — AI chat mijozlar uchun o'chiq. " : ''}
        Bugun: {data.replies.today} javob · Shu oy: {data.replies.month} javob
        (~${cost})
      </p>
      <p className="text-[11px] font-bold text-gray-400">
        Model: {data.model}
        {!data.enabled && ' · API kaliti kiritilmagan'}
      </p>
    </div>
  );
}
