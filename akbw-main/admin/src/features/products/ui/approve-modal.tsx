'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Modal, ModalContent, ModalTitle, ModalDescription } from '@/shared/ui/modal';
import { Button } from '@/shared/ui/button';
import type { IProduct } from '@/shared/config/api/product/product.model';
import { useChannelStatus, usePublishProduct } from '../lib/hooks';

interface Props {
  product: IProduct | null;
  onClose: () => void;
}

/** "Kutishda" mahsulotni tasdiqlash: saytga chiqadi, xohlansa Telegram kanalga ham yuboriladi */
export default function ApproveModal({ product, onClose }: Props) {
  const { data: channelStatus } = useChannelStatus();
  const publish = usePublishProduct();
  const [toChannel, setToChannel] = useState(true);

  useEffect(() => {
    if (product) setToChannel(true);
  }, [product]);

  const confirm = async () => {
    if (!product) return;
    await publish.mutateAsync({ id: product.id, postToChannel: !!channelStatus?.enabled && toChannel });
    onClose();
  };

  return (
    <Modal open={!!product} onOpenChange={publish.isPending ? () => {} : onClose}>
      <ModalContent className="max-w-md bg-white p-0 overflow-hidden border-none rounded-[32px] shadow-2xl">
        <div className="p-6 border-b border-gray-50 flex items-center gap-3 bg-green-50/40">
          <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center text-green-600">
            <CheckCircle2 size={20} />
          </div>
          <div>
            <ModalTitle className="text-lg font-black uppercase tracking-tight">Tasdiqlash</ModalTitle>
            <ModalDescription className="text-xs text-gray-500">
              «{product?.name}» saytda va ilovada sotuvga chiqadi.
            </ModalDescription>
          </div>
        </div>

        <div className="p-6 space-y-4">
          {channelStatus?.enabled ? (
            <label className="flex items-start gap-3 p-4 rounded-2xl border border-gray-100 cursor-pointer">
              <input
                type="checkbox"
                className="mt-1 h-5 w-5 accent-black"
                checked={toChannel}
                onChange={(e) => setToChannel(e.target.checked)}
              />
              <span>
                <span className="block text-xs font-black uppercase tracking-widest">Telegram kanalga ham yuborish</span>
                <span className="block text-xs text-gray-500">Rasm, narx, o‘lcham va ranglar bilan post chiqadi</span>
              </span>
            </label>
          ) : (
            <p className="text-xs text-gray-400">Telegram kanal ulanmagan — faqat saytga chiqadi.</p>
          )}
          <p className="text-xs text-gray-400">
            Kategoriya, o‘lcham, rang yoki nom yetishmasa, tizim nimani to‘ldirish kerakligini aytadi — «Tahrirlash» orqali to‘ldirasiz.
          </p>
        </div>

        <div className="p-6 border-t border-gray-50 flex justify-end gap-3">
          <Button variant="ghost" onClick={onClose} disabled={publish.isPending} className="rounded-2xl h-12 px-6 font-black uppercase tracking-widest text-[10px]">
            Bekor qilish
          </Button>
          <Button
            onClick={() => void confirm()}
            disabled={publish.isPending}
            className="rounded-2xl h-12 px-8 bg-black text-white font-black uppercase tracking-widest text-[10px]"
          >
            {publish.isPending ? 'Tasdiqlanmoqda…' : 'Tasdiqlash'}
          </Button>
        </div>
      </ModalContent>
    </Modal>
  );
}
