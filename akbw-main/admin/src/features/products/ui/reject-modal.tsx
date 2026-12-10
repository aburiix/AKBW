'use client';

import React, { useEffect, useState } from 'react';
import { XCircle } from 'lucide-react';
import { Modal, ModalContent, ModalTitle, ModalDescription } from '@/shared/ui/modal';
import { Button } from '@/shared/ui/button';
import type { IProduct } from '@/shared/config/api/product/product.model';
import { useRejectProduct } from '../lib/hooks';

interface Props {
  product: IProduct | null;
  onClose: () => void;
}

/** Brend mahsulotini rad etish: sabab brend kabinetida ko'rinadi, brend tuzatib qayta yuboradi */
export default function RejectModal({ product, onClose }: Props) {
  const reject = useRejectProduct();
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (product) setReason('');
  }, [product]);

  const ok = reason.trim().length >= 3;
  const confirm = async () => {
    if (!product || !ok) return;
    await reject.mutateAsync({ id: product.id, reason: reason.trim() });
    onClose();
  };

  return (
    <Modal open={!!product} onOpenChange={reject.isPending ? () => {} : onClose}>
      <ModalContent className="max-w-md bg-white p-0 overflow-hidden border-none rounded-[32px] shadow-2xl">
        <div className="p-6 border-b border-gray-50 flex items-center gap-3 bg-red-50/40">
          <div className="w-10 h-10 rounded-xl bg-red-100 flex items-center justify-center text-red-600">
            <XCircle size={20} />
          </div>
          <div>
            <ModalTitle className="text-lg font-black uppercase tracking-tight">Rad etish</ModalTitle>
            <ModalDescription className="text-xs text-gray-500">
              «{product?.name}»{product?.factory ? ` — ${product.factory.name}` : ''}. Sabab brend kabinetida ko‘rinadi.
              {product?.status === 'PUBLISHED' ? ' Mahsulot sotuvdan olinadi.' : ''}
            </ModalDescription>
          </div>
        </div>

        <div className="p-6 space-y-2">
          <label className="text-[10px] font-black uppercase tracking-widest text-gray-400">Sabab</label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
            rows={4}
            placeholder="Masalan: rasmlar sifatsiz, o‘lchamlar jadvali yo‘q"
            className="w-full rounded-2xl border border-gray-100 p-4 text-sm outline-none focus:border-black resize-none"
          />
        </div>

        <div className="p-6 border-t border-gray-50 flex justify-end gap-3">
          <Button variant="ghost" onClick={onClose} disabled={reject.isPending} className="rounded-2xl h-12 px-6 font-black uppercase tracking-widest text-[10px]">
            Bekor qilish
          </Button>
          <Button
            onClick={() => void confirm()}
            disabled={reject.isPending || !ok}
            className="rounded-2xl h-12 px-8 bg-red-600 hover:bg-red-700 text-white font-black uppercase tracking-widest text-[10px]"
          >
            {reject.isPending ? 'Yuborilmoqda…' : 'Rad etish'}
          </Button>
        </div>
      </ModalContent>
    </Modal>
  );
}
