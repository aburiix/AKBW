'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import {
  Modal,
  ModalContent,
  ModalTitle,
  ModalDescription,
} from '@/shared/ui/modal';
import type { IImportSettings } from '@/shared/config/api/product/product.model';
import { useImportSettings, useUpdateImportSettings } from '../lib/hooks';

export const FORMULA =
  'Narx = (asl narx × kurs + vazn × kargo) × (1 + ustama), yuqoriga yaxlitlanadi';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

const FIELDS: {
  key: keyof IImportSettings;
  label: string;
  hint: string;
  step?: string;
}[] = [
  {
    key: 'cny_rate',
    label: '1 yuan (¥) = so‘m',
    hint: 'Xitoy narxi shu kurs bilan so‘mga o‘giriladi',
    step: '1',
  },
  {
    key: 'usd_rate',
    label: '1 dollar ($) = so‘m',
    hint: 'Narx dollarda bo‘lsa',
    step: '1',
  },
  {
    key: 'cargo_per_kg',
    label: 'Kargo, 1 kg uchun (so‘m)',
    hint: 'Xitoy → O‘zbekiston yetkazish narxi',
    step: '1000',
  },
  {
    key: 'default_weight',
    label: 'Taxminiy vazn (kg)',
    hint: 'Sahifada vazn bo‘lmasa',
    step: '0.1',
  },
  {
    key: 'markup_percent',
    label: 'Ustama (%)',
    hint: 'Foyda + xarajatlar',
    step: '1',
  },
  {
    key: 'round_to',
    label: 'Yaxlitlash (so‘m)',
    hint: '1000 → 237 400 = 238 000',
    step: '100',
  },
  {
    key: 'max_images',
    label: 'Rasmlar soni (max)',
    hint: 'Har mahsulotdan nechta rasm olinsin',
    step: '1',
  },
];

/** Import sozlamalari formasi — modal (Mahsulotlar) va «Tizim → Import va narx» sahifasida bir xil */
export function ImportSettingsForm({
  active = true,
  onDone,
  onCancel,
}: {
  active?: boolean;
  onDone?: () => void;
  onCancel?: () => void;
}) {
  const { data, isLoading } = useImportSettings(active);
  const save = useUpdateImportSettings();
  const [form, setForm] = useState<IImportSettings | null>(null);

  useEffect(() => {
    if (data?.settings) setForm(data.settings);
  }, [data]);

  // namuna: ¥89 lik mahsulot yakuniy narxi
  const example = useMemo(() => {
    if (!form) return null;
    const base = 89 * form.cny_rate;
    const cargo = form.default_weight * form.cargo_per_kg;
    const raw = (base + cargo) * (1 + form.markup_percent / 100);
    const step = Math.max(1, form.round_to);
    return Math.ceil(raw / step) * step;
  }, [form]);

  const set = (key: keyof IImportSettings, value: string | boolean) =>
    setForm((f) =>
      f
        ? {
            ...f,
            [key]:
              typeof value === 'boolean'
                ? value
                : value === ''
                  ? 0
                  : Number(value),
          }
        : f,
    );

  const submit = async () => {
    if (!form) return;
    const {
      cny_rate,
      usd_rate,
      cargo_per_kg,
      default_weight,
      markup_percent,
      round_to,
      max_images,
      ai_enabled,
      style_notes,
    } = form;
    await save.mutateAsync({
      cny_rate,
      usd_rate,
      cargo_per_kg,
      default_weight,
      markup_percent,
      round_to,
      max_images,
      ai_enabled,
      style_notes,
    });
    onDone?.();
  };

  return (
    <>
      <div className="p-8 overflow-y-auto space-y-6">
        {isLoading || !form ? (
          <p className="text-sm text-gray-400">Yuklanmoqda…</p>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {FIELDS.map((f) => (
                <label key={f.key} className="space-y-1.5 block">
                  <span className="text-[10px] uppercase tracking-widest font-black text-gray-400">
                    {f.label}
                  </span>
                  <Input
                    type="number"
                    step={f.step}
                    min={0}
                    value={String(form[f.key] ?? '')}
                    onChange={(e) => set(f.key, e.target.value)}
                    className="h-12 rounded-2xl bg-gray-50 border-none font-bold"
                  />
                  <span className="block text-[11px] text-gray-400">
                    {f.hint}
                  </span>
                </label>
              ))}
            </div>

            {example !== null && (
              <div className="rounded-2xl bg-gray-50 p-4 text-sm">
                Namuna: <b>¥89</b> lik mahsulot ({form.default_weight} kg) →{' '}
                <b>{example.toLocaleString('ru-RU')} so‘m</b>
              </div>
            )}

            <label className="flex items-start gap-3 p-4 rounded-2xl border border-gray-100 cursor-pointer">
              <input
                type="checkbox"
                className="mt-1 h-5 w-5 accent-black"
                checked={form.ai_enabled}
                onChange={(e) => set('ai_enabled', e.target.checked)}
              />
              <span className="space-y-1">
                <span className="block text-xs font-black uppercase tracking-widest">
                  AI bilan matn tayyorlash
                </span>
                <span className="block text-xs text-gray-500">
                  Xitoycha nom va tavsifni AKBW uslubida o‘zbekcha, ruscha va
                  inglizchaga yozadi; o‘lcham va rangni aniqlaydi.
                  {!data?.ai_available && (
                    <b className="block text-amber-600 mt-1">
                      Serverda AI kaliti yo‘q — matn tarjima qilinmaydi
                      (deploy/set-anthropic.sh).
                    </b>
                  )}
                </span>
              </span>
            </label>

            <label className="space-y-1.5 block">
              <span className="text-[10px] uppercase tracking-widest font-black text-gray-400">
                Uslub bo‘yicha qo‘shimcha ko‘rsatma (ixtiyoriy)
              </span>
              <textarea
                className="w-full min-h-24 rounded-2xl bg-gray-50 p-4 text-sm outline-none"
                placeholder="Masalan: tavsifda albatta mato tarkibini yozing; nomda brend ishlatmang"
                value={form.style_notes}
                maxLength={2000}
                onChange={(e) =>
                  setForm((f) =>
                    f ? { ...f, style_notes: e.target.value } : f,
                  )
                }
              />
            </label>
          </>
        )}
      </div>

      <div className="p-8 border-t border-gray-50 flex justify-end gap-3 bg-gray-50/30">
        {onCancel && (
          <Button
            variant="ghost"
            onClick={onCancel}
            className="rounded-2xl h-12 px-6 font-black uppercase tracking-widest text-[10px]"
          >
            Bekor qilish
          </Button>
        )}
        <Button
          onClick={() => void submit()}
          disabled={!form || save.isPending}
          className="rounded-2xl h-12 px-8 bg-black text-white font-black uppercase tracking-widest text-[10px]"
        >
          {save.isPending ? 'Saqlanmoqda…' : 'Saqlash'}
        </Button>
      </div>
    </>
  );
}

/** Import: narx formulasi va AI sozlamalari (kengaytma va ommaviy import shu qoidalar bilan ishlaydi) */
export default function ImportSettingsModal({ isOpen, onClose }: Props) {
  return (
    <Modal open={isOpen} onOpenChange={onClose}>
      <ModalContent className="max-w-2xl bg-white p-0 overflow-hidden border-none rounded-[32px] shadow-2xl">
        <div className="flex flex-col max-h-[85vh]">
          <div className="p-8 border-b border-gray-50 bg-gray-50/30">
            <ModalTitle className="text-xl font-black uppercase tracking-tight">
              Import sozlamalari
            </ModalTitle>
            <ModalDescription className="text-xs text-gray-400 font-bold uppercase tracking-widest mt-1">
              {FORMULA}
            </ModalDescription>
          </div>
          <ImportSettingsForm
            active={isOpen}
            onDone={onClose}
            onCancel={onClose}
          />
        </div>
      </ModalContent>
    </Modal>
  );
}
