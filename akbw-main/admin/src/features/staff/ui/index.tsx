'use client';

import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  Copy,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  UserRound,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/shared/lib/utils';
import { extractError } from '@/shared/lib/extractError';
import { LEVEL_LABEL, canManageStaff, isDirector } from '@/shared/lib/access';
import { useAdminMe } from '@/widgets/header/lib/hooks';
import {
  deleteStaff,
  getStaff,
  getStaffMeta,
  type IStaff,
} from '@/shared/config/api/admin/staff.request';
import {
  Modal,
  ModalContent,
  ModalDescription,
  ModalTitle,
} from '@/shared/ui/modal';
import StaffModal from './StaffModal';

const LEVEL_STYLE: Record<string, string> = {
  DIRECTOR: 'bg-black text-white',
  MANAGER: 'bg-blue-600 text-white',
  WORKER: 'bg-gray-200 text-gray-700',
};

function CopyBtn({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1200);
      }}
      className="p-1.5 rounded-lg hover:bg-gray-100 cursor-pointer text-gray-500"
      aria-label="Nusxa olish"
    >
      {done ? <Check size={15} /> : <Copy size={15} />}
    </button>
  );
}

/** «Xodimlar»: faqat Direktor va ega. Xodim qöşiş / öçiriş, login avtomatik, ruxsatlar bölimlar böyiça. */
export default function Staff() {
  const qc = useQueryClient();
  const { data: meData } = useAdminMe();
  const me = meData?.admin;
  const allowed = canManageStaff(me);
  const director = isDirector(me);
  const { data: staff = [], isLoading } = useQuery({
    queryKey: ['staff'],
    queryFn: getStaff,
    enabled: allowed,
  });
  const { data: meta } = useQuery({
    queryKey: ['staff-meta'],
    queryFn: getStaffMeta,
    enabled: allowed,
  });

  const [editing, setEditing] = useState<IStaff | null>(null);
  const [open, setOpen] = useState(false);
  const [created, setCreated] = useState<{
    login: string;
    password: string;
    name: string;
  } | null>(null);

  // Direktor — hammani (Direktorni faqat ega); Menejer — öz qöşgan Ishçilarini va özini (faqat ma'lumot/parol)
  const canTouch = (s: IStaff) =>
    !s.is_owner &&
    (s.id === me?.id ||
      (director
        ? s.level !== 'DIRECTOR' || Boolean(me?.is_owner)
        : s.level === 'WORKER' && s.createdById === me?.id));
  const sectionCount = (s: IStaff) =>
    new Set(s.permissions.map((p) => p.split('.')[0])).size;

  const remove = async (s: IStaff) => {
    if (
      !window.confirm(
        `${s.name} ${s.lastName} öçirilsinmi? U admin panelga boşqa kira olmaydi.`,
      )
    )
      return;
    try {
      await deleteStaff(s.id);
      toast.success('Xodim öçirildi');
      qc.invalidateQueries({ queryKey: ['staff'] });
    } catch (e) {
      toast.error(extractError(e) || 'Öçirib bölmadi');
    }
  };

  if (isLoading || !meta) {
    return (
      <p className="p-10 text-center text-gray-400 font-bold animate-pulse">
        Yuklanmoqda...
      </p>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2">
            <ShieldCheck size={22} /> Xodimlar
          </h1>
          <p className="text-sm text-mute2 mt-1">
            {director
              ? `${staff.length} ta xodim · Direktor — hammasi, Menejer va Ishchi — faqat berilgan bölimlar`
              : 'Siz qöşgan Ishçilar · ularga faqat özingizda bor huquqlarni bera olasiz'}
          </p>
        </div>
        <button
          onClick={() => {
            setEditing(null);
            setOpen(true);
          }}
          className="h-11 px-5 rounded-xl bg-black text-white font-bold flex items-center gap-2 cursor-pointer"
        >
          <Plus size={18} /> Yangi xodim
        </button>
      </div>

      <div className="bg-white rounded-[24px] border border-gray-100 divide-y divide-gray-50 overflow-hidden">
        {staff.map((s) => (
          <div
            key={s.id}
            className="flex flex-wrap items-center gap-4 p-4 md:px-6"
          >
            <div className="w-11 h-11 rounded-full bg-gray-100 grid place-items-center shrink-0">
              <UserRound size={20} className="text-gray-400" />
            </div>
            <div className="min-w-[180px] flex-1">
              <div className="font-bold">
                {s.name} {s.lastName}
                {s.id === me?.id && (
                  <span className="ml-2 text-[11px] text-gray-400 font-semibold">
                    (siz)
                  </span>
                )}
              </div>
              <div className="text-xs text-gray-500 flex items-center gap-1">
                {s.login ? (
                  <>
                    <span className="font-mono">{s.login}</span>
                    <CopyBtn text={s.login} />
                  </>
                ) : (
                  <span>login yöq — telefon bilan kiradi</span>
                )}
                <span className="mx-1">·</span>
                {s.phone}
                {director && s.createdBy && s.createdBy.id !== me?.id && (
                  <span className="ml-1 text-gray-400">
                    · qöşgan: {s.createdBy.name} {s.createdBy.lastName}
                  </span>
                )}
              </div>
            </div>
            <span
              className={cn(
                'px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wide',
                s.is_owner ? 'bg-amber-500 text-white' : LEVEL_STYLE[s.level],
              )}
            >
              {s.is_owner ? 'Ega' : LEVEL_LABEL[s.level]}
            </span>
            <span className="text-xs font-semibold text-gray-500 w-28">
              {s.is_owner || s.level === 'DIRECTOR'
                ? 'Hamma bölim'
                : `${sectionCount(s)} ta bölim`}
            </span>
            <div className="flex gap-1 ml-auto">
              {canTouch(s) && (
                <button
                  onClick={() => {
                    setEditing(s);
                    setOpen(true);
                  }}
                  className="p-2 rounded-lg hover:bg-gray-100 cursor-pointer"
                  aria-label="Tahrirlaş"
                >
                  <Pencil size={17} />
                </button>
              )}
              {canTouch(s) && s.id !== me?.id && (
                <button
                  onClick={() => remove(s)}
                  className="p-2 rounded-lg hover:bg-red-50 text-red-600 cursor-pointer"
                  aria-label="Öçiriş"
                >
                  <Trash2 size={17} />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <StaffModal
        open={open}
        onClose={() => setOpen(false)}
        meta={meta}
        staff={editing}
        isSelf={Boolean(editing && editing.id === me?.id)}
        onSaved={(c) => {
          setOpen(false);
          qc.invalidateQueries({ queryKey: ['staff'] });
          qc.invalidateQueries({ queryKey: ['admin-me'] });
          if (c) setCreated(c);
        }}
      />

      {/* Yangi xodimning kiriş ma'lumotlari — bir marta körsatiladi */}
      <Modal open={!!created} onOpenChange={(v) => !v && setCreated(null)}>
        <ModalContent className="max-w-md bg-white rounded-[24px] border-none p-7">
          <ModalTitle className="text-xl font-black">Xodim qöşildi</ModalTitle>
          <ModalDescription className="text-sm text-gray-500 mt-1">
            {created?.name} uçun kiriş ma&apos;lumotlari. Parol boşqa
            körsatilmaydi — hozir nusxa olib, xodimga bering.
          </ModalDescription>
          <div className="mt-5 space-y-2">
            {[
              ['Sayt', 'admin.akbw.uz'],
              ['Login', created?.login ?? ''],
              ['Parol', created?.password ?? ''],
            ].map(([k, v]) => (
              <div
                key={k}
                className="flex items-center gap-2 rounded-xl bg-gray-50 px-4 py-3"
              >
                <span className="w-14 text-[11px] font-black uppercase text-gray-400">
                  {k}
                </span>
                <span className="flex-1 font-mono font-bold break-all">
                  {v}
                </span>
                <CopyBtn text={v} />
              </div>
            ))}
          </div>
          <button
            onClick={() => setCreated(null)}
            className="mt-6 w-full h-11 rounded-xl bg-black text-white font-bold cursor-pointer"
          >
            Tayyor
          </button>
        </ModalContent>
      </Modal>
    </div>
  );
}
