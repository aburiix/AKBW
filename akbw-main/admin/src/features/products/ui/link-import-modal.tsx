'use client';

import React, { useState } from 'react';
import { Link2, Loader2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Modal, ModalContent, ModalTitle, ModalDescription } from '@/shared/ui/modal';
import { useCategories } from '../../categories/lib/hooks';
import { useImportLink } from '../lib/hooks';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  /** muvaffaqiyatli qo'shilgach — ro'yxatni "Kutishda" ga o'tkazish */
  onDone: () => void;
}

/**
 * Link orqali qo'shish: admin faqat havolani beradi. Server sahifani ochadi, nom/narx/rasmlarni oladi,
 * AI matnni moslaydi, narxni formula bilan hisoblaydi → mahsulot "Kutishda" bo'limiga tushadi.
 */
export default function LinkImportModal({ isOpen, onClose, onDone }: Props) {
  const [url, setUrl] = useState('');
  const [categoryId, setCategoryId] = useState<string>('');
  const { data: categories = [] } = useCategories();
  const importLink = useImportLink();

  const valid = /^https?:\/\/\S+\.\S+/.test(url.trim());

  const submit = async () => {
    if (!valid) return;
    await importLink.mutateAsync({
      url: url.trim(),
      ...(categoryId ? { categories: [Number(categoryId)] } : {}),
    });
    setUrl('');
    onDone();
    onClose();
  };

  return (
    <Modal open={isOpen} onOpenChange={importLink.isPending ? () => {} : onClose}>
      <ModalContent className="max-w-xl bg-white p-0 overflow-hidden border-none rounded-[32px] shadow-2xl">
        <div className="p-8 border-b border-gray-50 bg-gray-50/30">
          <ModalTitle className="text-xl font-black uppercase tracking-tight">Link orqali qo‘shish</ModalTitle>
          <ModalDescription className="text-xs text-gray-400 font-bold uppercase tracking-widest mt-1">
            Mahsulot «Kutishda» bo‘limiga tushadi — tasdiqlaguningizcha saytda ko‘rinmaydi
          </ModalDescription>
        </div>

        <form
          className="p-8 space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <label className="space-y-1.5 block">
            <span className="text-[10px] uppercase tracking-widest font-black text-gray-400">Mahsulot havolasi</span>
            <div className="relative">
              <Link2 size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
              <Input
                autoFocus
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://detail.1688.com/offer/…"
                className="pl-11 h-12 rounded-2xl bg-gray-50 border-none font-medium"
                disabled={importLink.isPending}
              />
            </div>
          </label>

          <label className="space-y-1.5 block">
            <span className="text-[10px] uppercase tracking-widest font-black text-gray-400">Kategoriya (ixtiyoriy)</span>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              disabled={importLink.isPending}
              className="w-full h-12 rounded-2xl bg-gray-50 px-4 text-sm font-medium outline-none"
            >
              <option value="">— keyin tanlayman —</option>
              {categories.map((c: { id: number; name: string }) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>

          {importLink.isPending ? (
            <div className="flex items-center gap-3 rounded-2xl bg-gray-50 p-4 text-sm text-gray-600">
              <Loader2 size={18} className="animate-spin" />
              Sahifa o‘qilmoqda, rasmlar yuklanmoqda va matn tayyorlanmoqda… (1 daqiqagacha)
            </div>
          ) : (
            <p className="text-xs text-gray-400 leading-relaxed">
              Narx Import sozlamalaridagi kurs, kargo va ustama bilan hisoblanadi. Ba’zi saytlar (1688, Taobao) serverni
              bloklashi mumkin — unda tizim aytadi va mahsulotni Chrome kengaytmasi bilan qo‘shasiz.
            </p>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={onClose}
              disabled={importLink.isPending}
              className="rounded-2xl h-12 px-6 font-black uppercase tracking-widest text-[10px]"
            >
              Bekor qilish
            </Button>
            <Button
              type="submit"
              disabled={!valid || importLink.isPending}
              className="rounded-2xl h-12 px-8 bg-black text-white font-black uppercase tracking-widest text-[10px]"
            >
              {importLink.isPending ? 'Qo‘shilmoqda…' : 'Qo‘shish'}
            </Button>
          </div>
        </form>
      </ModalContent>
    </Modal>
  );
}
