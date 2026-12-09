'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { useFactoryAuthStore } from '@/features/auth/model/auth.store';
import { OwnerBrand, ownerEnterFactory, ownerTouchId } from './owner';

/** Touch ID → brend tanlaş → kabinetga kiriş */
export function useOwnerEnter() {
  const [brands, setBrands] = useState<OwnerBrand[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const start = async () => {
    setBusy(true);
    try {
      setBrands(await ownerTouchId());
    } catch (e: any) {
      if (e?.name === 'NotAllowedError') toast.error('Bekor qilindi');
      else
        toast.error(
          e?.response?.data?.message || 'Touch ID bilan kirib bölmadi',
        );
    } finally {
      setBusy(false);
    }
  };

  /** Ega sessiyasi bor bölsa (12 soat) — Touch ID siz röyxatni qayta oçiş */
  const reopen = async (list?: OwnerBrand[]) => {
    if (list) setBrands(list);
    else await start();
  };

  const pick = async (b: OwnerBrand) => {
    setBusyId(b.id);
    try {
      const d = await ownerEnterFactory(b.id);
      useFactoryAuthStore.getState().setAuth(d.token, d.factory);
      toast.success(`${b.name} kabineti (ega rejimi)`);
      window.location.href = '/uz/dashboard';
    } catch (e: any) {
      if (e?.message === 'OWNER_SESSION' || e?.response?.status === 401) {
        toast.error('Ega sessiyasi tugadi — qayta Touch ID');
        setBrands(null);
      } else toast.error(e?.response?.data?.message || 'Kirib bölmadi');
    } finally {
      setBusyId(null);
    }
  };

  return { brands, setBrands, busy, busyId, start, reopen, pick };
}
