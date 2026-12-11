'use client';

import React, { useEffect, useState } from 'react';
import { Fingerprint, Trash2, Loader2, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/shared/ui/button';
import { adminMeRequest } from '@/shared/config/api/admin/admin.request';
import {
  OwnerAuditItem,
  OwnerPasskey,
  ownerAuditRequest,
  ownerDeletePasskeyRequest,
  ownerPasskeysRequest,
  passkeySupported,
  registerOwnerPasskey,
} from '@/shared/config/api/owner/owner.request';
import { extractError } from '@/shared/lib/extractError';

const ACTION: Record<string, string> = {
  login: 'Kirdi',
  enter_factory: 'Brend kabinetiga kirdi',
  passkey_added: 'Qurilma ulandi',
  passkey_removed: 'Qurilma öçirildi',
};
const TARGET: Record<string, string> = {
  admin: 'Admin panel',
  hst: 'AKBW | HAMKOR',
  site: 'akbw.uz',
};
const fmt = (s: string | null) =>
  s ? new Date(s).toLocaleString('ru-RU') : '—';

/** Faqat loyiha egasiga körinadi: Touch ID ulash, qurilmalar va kirişlar jurnali */
export default function OwnerCard() {
  const [isOwner, setIsOwner] = useState(false);
  const [keys, setKeys] = useState<OwnerPasskey[]>([]);
  const [audit, setAudit] = useState<OwnerAuditItem[]>([]);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const [k, a] = await Promise.all([
      ownerPasskeysRequest(),
      ownerAuditRequest(),
    ]);
    setKeys(k);
    setAudit(a);
  };

  useEffect(() => {
    adminMeRequest()
      .then((r) => {
        if (r?.admin?.is_owner) {
          setIsOwner(true);
          load().catch(() => {});
        }
      })
      .catch(() => {});
  }, []);

  if (!isOwner) return null;

  const add = async () => {
    if (!passkeySupported()) {
      toast.error(
        'Bu brauzer Touch ID ni qöllamaydi. Safari yoki Chrome da oçing.',
      );
      return;
    }
    setBusy(true);
    try {
      const r = await registerOwnerPasskey(
        navigator.platform.includes('Mac')
          ? 'Mac (Touch ID)'
          : navigator.platform || 'Qurilma',
      );
      toast.success(r.message);
      await load();
    } catch (e: any) {
      if (e?.name === 'NotAllowedError') toast.error('Bekor qilindi');
      else if (e?.name === 'InvalidStateError')
        toast.error('Bu qurilma allaqaçon ulangan');
      else toast.error(extractError(e) || 'Ulab bölmadi');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: number) => {
    if (
      !confirm('Bu qurilmani öçirasizmi? Undan Touch ID bilan kirib bölmaydi.')
    )
      return;
    await ownerDeletePasskeyRequest(id);
    await load();
  };

  return (
    <div className="bg-white rounded-[32px] border border-gray-100 shadow-sm overflow-hidden">
      <div className="p-8 border-b border-gray-50 flex flex-wrap gap-4 justify-between items-center">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-black text-white flex items-center justify-center">
            <ShieldCheck size={20} />
          </div>
          <div>
            <h2 className="text-sm font-black uppercase tracking-widest">
              Loyiha egasi
            </h2>
            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">
              Touch ID bilan admin, hamkor kabineti va akbw.uz ga kiriş
            </p>
          </div>
        </div>
        <Button
          onClick={add}
          disabled={busy}
          className="rounded-2xl bg-black text-white h-11 px-6 text-[10px] font-black uppercase tracking-widest flex items-center gap-2 cursor-pointer"
        >
          {busy ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            <Fingerprint size={16} />
          )}
          Şu qurilmani ulaş
        </Button>
      </div>

      <div className="p-8 space-y-8">
        <div>
          <p className="text-[10px] uppercase tracking-widest font-black text-gray-400 mb-3">
            Ulangan qurilmalar
          </p>
          {keys.length === 0 ? (
            <p className="text-sm text-gray-500">
              Hali qurilma ulanmagan. «Şu qurilmani ulaş» ni bosing va
              barmoğingizni Touch ID ga qöying.
            </p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {keys.map((k) => (
                <li
                  key={k.id}
                  className="flex items-center justify-between py-3 text-sm"
                >
                  <span className="flex items-center gap-3">
                    <Fingerprint size={18} className="text-gray-400" />
                    <span>
                      <b>{k.device_name || 'Qurilma'}</b>
                      <span className="block text-xs text-gray-400">
                        Ulangan: {fmt(k.createdAt)} · oxirgi kiriş:{' '}
                        {fmt(k.last_used_at)}
                      </span>
                    </span>
                  </span>
                  <button
                    onClick={() => remove(k.id)}
                    className="text-gray-400 hover:text-red-600 cursor-pointer"
                    title="Öçiriş"
                  >
                    <Trash2 size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <p className="text-[10px] uppercase tracking-widest font-black text-gray-400 mb-3">
            Kirişlar jurnali
          </p>
          {audit.length === 0 ? (
            <p className="text-sm text-gray-500">Hali yozuv yöq.</p>
          ) : (
            <ul className="text-xs space-y-1.5 max-h-72 overflow-auto">
              {audit.slice(0, 50).map((a) => (
                <li key={a.id} className="flex gap-3">
                  <span className="text-gray-400 w-36 shrink-0">
                    {fmt(a.createdAt)}
                  </span>
                  <span>
                    {ACTION[a.action] ?? a.action}
                    {a.target && `: ${TARGET[a.target] ?? a.target}`}
                    <span className="text-gray-400"> · {a.ip}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
