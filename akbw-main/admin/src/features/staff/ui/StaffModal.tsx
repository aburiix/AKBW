'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Eye, EyeOff, RefreshCw, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  Modal,
  ModalContent,
  ModalDescription,
  ModalTitle,
} from '@/shared/ui/modal';
import { Input } from '@/shared/ui/input';
import { cn } from '@/shared/lib/utils';
import { extractError } from '@/shared/lib/extractError';
import { LEVEL_LABEL, type Level } from '@/shared/lib/access';
import {
  createStaff,
  updateStaff,
  type IStaff,
  type IStaffMeta,
} from '@/shared/config/api/admin/staff.request';

type Mode = 'none' | 'view' | 'edit';

/** "Aziz Karimov" → "aziz.karimov" (server ham xuddi shunday yasaydi, band bölsa raqam qöşadi) */
const CYR: Record<string, string> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  ғ: 'g',
  д: 'd',
  е: 'e',
  ё: 'yo',
  ж: 'j',
  з: 'z',
  и: 'i',
  й: 'y',
  к: 'k',
  қ: 'q',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ў: 'o',
  ф: 'f',
  х: 'x',
  ҳ: 'h',
  ц: 's',
  ч: 'ch',
  ш: 'sh',
  щ: 'sh',
  ъ: '',
  ы: 'i',
  ь: '',
  э: 'e',
  ю: 'yu',
  я: 'ya',
};
const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[а-яёғқўҳ]/g, (c) => CYR[c] ?? '')
    .replace(/ö/g, 'o')
    .replace(/ğ/g, 'g')
    .replace(/ş/g, 'sh')
    .replace(/ç/g, 'ch')
    .replace(/[^a-z0-9]/g, '');
const loginPreview = (name: string, lastName: string) =>
  ([slug(name), slug(lastName)].filter(Boolean).join('.') || 'xodim').slice(
    0,
    24,
  );

/** Esda qoladigan, lekin taxmin qilib bölmaydigan parol: 10 belgi */
function randomPassword() {
  const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const a = new Uint32Array(10);
  crypto.getRandomValues(a);
  return Array.from(a, (n) => chars[n % chars.length]).join('');
}

function modesFrom(perms: string[]): Record<string, Mode> {
  const out: Record<string, Mode> = {};
  for (const p of perms) {
    const [s, a] = p.split('.');
    if (!s) continue;
    if (a === 'edit') out[s] = 'edit';
    else if (a === 'view' && out[s] !== 'edit') out[s] = 'view';
  }
  return out;
}
const permsFrom = (modes: Record<string, Mode>) =>
  Object.entries(modes)
    .filter(([, m]) => m !== 'none')
    .map(([s, m]) => `${s}.${m}`);

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: (created?: {
    login: string;
    password: string;
    name: string;
  }) => void;
  meta: IStaffMeta;
  staff: IStaff | null; // null — yangi xodim
  isSelf: boolean;
}

export default function StaffModal({
  open,
  onClose,
  onSaved,
  meta,
  staff,
  isSelf,
}: Props) {
  const [name, setName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('+998');
  const [login, setLogin] = useState('');
  const [loginTouched, setLoginTouched] = useState(false);
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(true);
  const [level, setLevel] = useState<Level>('WORKER');
  const [modes, setModes] = useState<Record<string, Mode>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (staff) {
      setName(staff.name);
      setLastName(staff.lastName);
      setPhone(staff.phone);
      setLogin(staff.login ?? '');
      setLoginTouched(true);
      setPassword('');
      setShowPass(false);
      setLevel(staff.level);
      setModes(modesFrom(staff.permissions));
    } else {
      setName('');
      setLastName('');
      setPhone('+998');
      setLogin('');
      setLoginTouched(false);
      setPassword(randomPassword());
      setShowPass(true);
      const first: Level = meta.levels.includes('WORKER')
        ? 'WORKER'
        : (meta.levels[0] ?? 'WORKER');
      setLevel(first);
      setModes(first === 'DIRECTOR' ? {} : modesFrom(meta.presets[first]));
    }
  }, [open, staff, meta]);

  const autoLogin = useMemo(
    () => loginPreview(name, lastName),
    [name, lastName],
  );
  const shownLogin = loginTouched ? login : autoLogin;

  const pickLevel = (l: Level) => {
    setLevel(l);
    if (l !== 'DIRECTOR') setModes(modesFrom(meta.presets[l]));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staff && password.length < 8)
      return toast.error('Parol kamida 8 ta belgi bölsin');
    if (staff && password && password.length < 8)
      return toast.error('Parol kamida 8 ta belgi bölsin');
    setSaving(true);
    try {
      const body = {
        name: name.trim(),
        lastName: lastName.trim(),
        phone: phone.replace(/[\s()-]/g, ''),
        ...(isSelf
          ? {}
          : {
              level,
              permissions: level === 'DIRECTOR' ? [] : permsFrom(modes),
            }),
        ...(password ? { password } : {}),
        ...(loginTouched && shownLogin
          ? { login: shownLogin.trim().toLowerCase() }
          : {}),
      };
      if (staff) {
        await updateStaff(staff.id, body);
        toast.success('Saqlandi');
        onSaved();
      } else {
        const r = await createStaff({
          ...body,
          level,
          permissions: body.permissions ?? [],
          password,
        });
        onSaved({
          login: r.admin.login ?? shownLogin,
          password,
          name: `${r.admin.name} ${r.admin.lastName}`,
        });
      }
    } catch (err) {
      toast.error(extractError(err) || 'Saqlab bölmadi');
    } finally {
      setSaving(false);
    }
  };

  const levels = meta.levels;
  // Faqat shu xodim bera oladigan bölimlar; "staff" — faqat Menejerga
  const sections = meta.sections.filter(
    (s) => meta.grantable[s.key] && (s.key !== 'staff' || level === 'MANAGER'),
  );
  const field = 'h-12 bg-gray-50 border-none rounded-xl font-semibold';
  const lbl =
    'text-[10px] font-black uppercase tracking-widest text-gray-400 block mb-2';

  return (
    <Modal open={open} onOpenChange={(v) => !v && onClose()}>
      <ModalContent className="max-w-3xl bg-white p-0 overflow-hidden border-none rounded-[28px] shadow-2xl max-h-[92dvh] flex flex-col">
        <form onSubmit={submit} className="flex flex-col min-h-0">
          <div className="px-7 py-5 border-b border-gray-100 flex justify-between items-center">
            <div>
              <ModalTitle className="text-xl font-black tracking-tight">
                {staff ? 'Xodimni tahrirlaş' : 'Yangi xodim'}
              </ModalTitle>
              <ModalDescription className="text-xs text-gray-400 font-semibold mt-1">
                Login avtomatik yaratiladi, parolni siz berasiz
              </ModalDescription>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-full hover:bg-gray-100 cursor-pointer"
              aria-label="Yopiş"
            >
              <X size={20} />
            </button>
          </div>

          <div className="p-7 overflow-y-auto grid gap-7 md:grid-cols-2">
            {/* Ma'lumotlar */}
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={lbl}>Ism</label>
                  <Input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={field}
                  />
                </div>
                <div>
                  <label className={lbl}>Familiya</label>
                  <Input
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className={field}
                  />
                </div>
              </div>
              <div>
                <label className={lbl}>Telefon</label>
                <Input
                  required
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className={field}
                />
              </div>
              <div>
                <label className={lbl}>
                  Login {!staff && !loginTouched && '(avtomatik)'}
                </label>
                <Input
                  value={shownLogin}
                  onChange={(e) => {
                    setLoginTouched(true);
                    setLogin(e.target.value.toLowerCase());
                  }}
                  autoCapitalize="none"
                  className={cn(field, 'font-mono')}
                />
                {!staff && (
                  <p className="text-[11px] text-gray-400 mt-1">
                    Band bölsa, oxiriga raqam qöşiladi (masalan {autoLogin}2).
                  </p>
                )}
              </div>
              <div>
                <label className={lbl}>
                  {staff ? 'Yangi parol (böş qolsa özgarmaydi)' : 'Parol'}
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Input
                      type={showPass ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="new-password"
                      className={cn(field, 'font-mono pr-11')}
                      required={!staff}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 cursor-pointer"
                      aria-label={showPass ? 'Yashiriş' : 'Körsatiş'}
                    >
                      {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPassword(randomPassword());
                      setShowPass(true);
                    }}
                    className="h-12 px-3 rounded-xl bg-gray-100 hover:bg-gray-200 cursor-pointer"
                    title="Yangi parol yaratiş"
                  >
                    <RefreshCw size={18} />
                  </button>
                </div>
              </div>

              <div>
                <label className={lbl}>Daraja</label>
                {isSelf ? (
                  <p className="text-sm font-semibold">
                    {LEVEL_LABEL[level]} — öz darajangizni özgartira olmaysiz
                  </p>
                ) : (
                  <div
                    className={cn(
                      'grid gap-2',
                      levels.length === 3
                        ? 'grid-cols-3'
                        : levels.length === 2
                          ? 'grid-cols-2'
                          : 'grid-cols-1',
                    )}
                  >
                    {levels.map((l) => (
                      <button
                        key={l}
                        type="button"
                        onClick={() => pickLevel(l)}
                        className={cn(
                          'h-11 rounded-xl border-2 text-sm font-bold cursor-pointer transition-all',
                          level === l
                            ? 'border-black bg-black text-white'
                            : 'border-gray-100 text-gray-600 hover:border-gray-300',
                        )}
                      >
                        {LEVEL_LABEL[l]}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Ruxsatlar */}
            <div>
              <label className={lbl}>Nimalarni boshqara oladi</label>
              {level === 'DIRECTOR' ? (
                <p className="rounded-xl bg-gray-50 p-4 text-sm font-semibold text-gray-600">
                  Direktor hamma bölimni köradi va özgartiradi, «Xodimlar»
                  bölimini ham boshqaradi.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {sections.map((s) => {
                    const m = modes[s.key] ?? 'none';
                    const cap = meta.grantable[s.key];
                    return (
                      <div
                        key={s.key}
                        className="flex items-center gap-2 rounded-xl bg-gray-50 px-3 py-2"
                      >
                        <span className="flex-1 text-[13px] font-semibold">
                          {s.label}
                        </span>
                        <div
                          className="flex rounded-lg bg-white p-0.5 text-[11px] font-bold"
                          role="radiogroup"
                          aria-label={s.label}
                        >
                          {(
                            [
                              ['none', 'Yöq'],
                              ['view', 'Köriş'],
                              ['edit', 'Özgartiriş'],
                            ] as [Mode, string][]
                          ).map(([v, t]) => (
                            <button
                              key={v}
                              type="button"
                              role="radio"
                              aria-checked={m === v}
                              disabled={
                                isSelf || (v === 'edit' && cap !== 'edit')
                              }
                              title={
                                v === 'edit' && cap !== 'edit'
                                  ? 'Sizda bu bölimda faqat köriş huquqi bor'
                                  : undefined
                              }
                              onClick={() =>
                                setModes((prev) => ({ ...prev, [s.key]: v }))
                              }
                              className={cn(
                                'px-2 py-1 rounded-md cursor-pointer disabled:cursor-default disabled:opacity-30',
                                m === v
                                  ? v === 'none'
                                    ? 'bg-gray-200'
                                    : 'bg-black text-white'
                                  : 'text-gray-500',
                              )}
                            >
                              {t}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                  <p className="text-[11px] text-gray-400 pt-1">
                    Darajani tanlasangiz, ruxsatlar avtomatik belgilanadi —
                    keyin xohlaganingizça özgartiring.
                    {sections.length < meta.sections.length &&
                      ' Faqat özingizda bor huquqlarni bera olasiz.'}
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="px-7 py-4 border-t border-gray-100 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-11 px-5 rounded-xl font-bold text-gray-600 hover:bg-gray-100 cursor-pointer"
            >
              Bekor qiliş
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-11 px-6 rounded-xl bg-black text-white font-bold disabled:opacity-40 cursor-pointer"
            >
              {saving ? 'Saqlanmoqda…' : staff ? 'Saqlaş' : 'Xodim qöşiş'}
            </button>
          </div>
        </form>
      </ModalContent>
    </Modal>
  );
}
