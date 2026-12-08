'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Loader2,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
} from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/lib/utils';
import { useRegisterFactory } from '../lib/hooks';
import AuthShell, { authInput, authLabel } from './auth-shell';

const digits = (v: string, max: number) => v.replace(/\D/g, '').slice(0, max);

/** +998 90 123 45 67 ko'rinishida */
const formatPhone = (v: string) => {
  let d = v.replace(/\D/g, '');
  if (!d.startsWith('998')) d = '998' + d.replace(/^998?/, '');
  d = d.slice(0, 12);
  const p = [
    d.slice(0, 3),
    d.slice(3, 5),
    d.slice(5, 8),
    d.slice(8, 10),
    d.slice(10, 12),
  ].filter(Boolean);
  return '+' + p.join(' ');
};

interface Form {
  name: string;
  phone: string;
  address: string;
  login: string;
  password: string;
  password2: string;
  bank_name: string;
  bank_account: string;
  bank_mfo: string;
  bank_inn: string;
}

function check(f: Form): string | null {
  if (f.name.trim().length < 2) return 'Brend nomini yozing';
  if (f.phone.replace(/\D/g, '').length !== 12)
    return 'Telefon raqamini töliq kiriting: +998 XX XXX XX XX';
  if (f.address.trim().length < 5) return 'Manzilni töliqroq yozing';
  if (!/^[a-z0-9_.-]{3,32}$/i.test(f.login.trim()))
    return 'Login 3–32 belgi: lotin harflari, raqam, _ . -';
  if (f.password.length < 8) return 'Parol kamida 8 belgi bölsin';
  if (f.password !== f.password2) return 'Parollar bir xil emas';
  if (f.bank_account && f.bank_account.length !== 20)
    return 'Hisob raqami 20 ta raqam bölsin';
  if (f.bank_mfo && f.bank_mfo.length !== 5) return 'MFO 5 ta raqam bölsin';
  if (f.bank_inn && ![9, 14].includes(f.bank_inn.length))
    return 'INN 9 yoki 14 ta raqam bölsin';
  return null;
}

export default function RegistrationForm() {
  const [f, setF] = useState<Form>({
    name: '',
    phone: '+998 ',
    address: '',
    login: '',
    password: '',
    password2: '',
    bank_name: '',
    bank_account: '',
    bank_mfo: '',
    bank_inn: '',
  });
  const [show, setShow] = useState(false);
  const [bankOpen, setBankOpen] = useState(false);
  const [localErr, setLocalErr] = useState<string | null>(null);
  const reg = useRegisterFactory();
  const set = (k: keyof Form, v: string) => setF((s) => ({ ...s, [k]: v }));

  const serverErr: any = reg.error;
  const errMessage =
    localErr ||
    (serverErr
      ? serverErr.response?.data?.message ||
        (serverErr.response
          ? 'Xatolik yuz berdi'
          : 'Server bilan aloqa yöq. Internetni tekşiring.')
      : null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const err = check(f);
    setLocalErr(err);
    if (err) return;
    const { password2: _p2, ...rest } = f;
    reg.mutate({
      ...rest,
      name: f.name.trim(),
      address: f.address.trim(),
      login: f.login.trim().toLowerCase(),
      phone: '+' + f.phone.replace(/\D/g, ''),
      bank_name: f.bank_name.trim(),
    });
  };

  if (reg.isSuccess) {
    return (
      <AuthShell>
        <div className="w-full max-w-md mx-auto">
          <CheckCircle2 className="text-green-600" size={48} />
          <h1 className="text-3xl font-black uppercase tracking-tighter mt-5">
            Ariza qabul qilindi
          </h1>
          <p className="text-sm text-gray-500 mt-3 leading-relaxed">
            Login: <b className="text-black">{f.login.trim().toLowerCase()}</b>.
            Admin tasdiqlagaç şu login va parol bilan kirasiz.
          </p>
          <ol className="mt-8 space-y-4">
            {[
              [
                'Admin arizani körib çiqadi',
                'Kerak bölsa, siz bilan telefon orqali boğlanadi.',
              ],
              [
                'Kabinetga kirib profilni töldirasiz',
                'BTS jönatiş filiali va bank rekvizitlari.',
              ],
              ['Mahsulot qöşasiz', 'Admin tekşirgaç saytda sotuvga çiqadi.'],
            ].map(([t, d], i) => (
              <li key={t} className="flex gap-4">
                <span className="w-8 h-8 rounded-full bg-black text-white text-xs font-black flex items-center justify-center shrink-0">
                  {i + 1}
                </span>
                <div>
                  <p className="font-black text-sm">{t}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{d}</p>
                </div>
              </li>
            ))}
          </ol>
          <Link
            href="/uz/login"
            className="inline-flex items-center justify-center w-full h-14 mt-10 rounded-2xl bg-black text-white font-black uppercase tracking-widest text-[10px]"
          >
            Kiriş sahifasiga
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell wide>
      <div className="w-full max-w-xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-black uppercase tracking-tighter">
            Röyxatdan ötiş
          </h1>
          <p className="text-xs text-gray-400 font-bold uppercase tracking-widest mt-2">
            Brendingizni AKBW marketpleysiga qöşing
          </p>
        </div>

        {errMessage && (
          <div className="flex gap-3 rounded-2xl p-4 mb-6 text-sm bg-red-50 text-red-700">
            <AlertCircle size={18} className="shrink-0" />
            <p>{errMessage}</p>
          </div>
        )}

        <form onSubmit={submit} className="space-y-6" noValidate>
          <div className="grid sm:grid-cols-2 gap-5">
            <div className="space-y-2">
              <label className={authLabel}>Brend nomi *</label>
              <input
                className={authInput}
                value={f.name}
                maxLength={100}
                onChange={(e) => set('name', e.target.value)}
                placeholder="Brendingiz nomi"
              />
            </div>
            <div className="space-y-2">
              <label className={authLabel}>Telefon *</label>
              <input
                className={authInput}
                inputMode="tel"
                value={f.phone}
                onChange={(e) => set('phone', formatPhone(e.target.value))}
                placeholder="+998 90 123 45 67"
                autoComplete="tel"
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <label className={authLabel}>
                Manzil (işlab çiqariş yoki ombor) *
              </label>
              <input
                className={authInput}
                value={f.address}
                maxLength={300}
                onChange={(e) => set('address', e.target.value)}
                placeholder="Toşkent ş., Yunusobod tumani, …"
              />
            </div>
          </div>

          <div className="pt-6 border-t border-gray-100 grid sm:grid-cols-3 gap-5">
            <div className="space-y-2">
              <label className={authLabel}>Login *</label>
              <input
                className={authInput}
                value={f.login}
                maxLength={32}
                autoCapitalize="none"
                autoComplete="username"
                onChange={(e) =>
                  set('login', e.target.value.replace(/\s/g, ''))
                }
                placeholder="brend_nomi"
              />
            </div>
            <div className="space-y-2">
              <label className={authLabel}>Parol *</label>
              <div className="relative">
                <input
                  type={show ? 'text' : 'password'}
                  className={cn(authInput, 'pr-12')}
                  value={f.password}
                  maxLength={72}
                  autoComplete="new-password"
                  onChange={(e) => set('password', e.target.value)}
                  placeholder="Kamida 8 belgi"
                />
                <button
                  type="button"
                  onClick={() => setShow((v) => !v)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-black cursor-pointer"
                  aria-label={show ? 'Parolni yaşiriş' : 'Parolni körsatiş'}
                >
                  {show ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <label className={authLabel}>Parol (takror) *</label>
              <input
                type={show ? 'text' : 'password'}
                className={authInput}
                value={f.password2}
                maxLength={72}
                autoComplete="new-password"
                onChange={(e) => set('password2', e.target.value)}
              />
            </div>
          </div>

          <div className="pt-6 border-t border-gray-100">
            <button
              type="button"
              onClick={() => setBankOpen((v) => !v)}
              className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-gray-500 hover:text-black cursor-pointer"
            >
              <ChevronDown
                size={16}
                className={cn('transition-transform', bankOpen && 'rotate-180')}
              />
              Bank rekvizitlari (ixtiyoriy)
            </button>
            <p className="text-xs text-gray-400 mt-1 ml-6">
              Keyin kabinetdagi «Profil» bölimida ham töldiriş mumkin.
            </p>
            {bankOpen && (
              <div className="grid sm:grid-cols-2 gap-5 mt-5">
                <div className="space-y-2">
                  <label className={authLabel}>Bank nomi</label>
                  <input
                    className={authInput}
                    value={f.bank_name}
                    maxLength={100}
                    onChange={(e) => set('bank_name', e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <label className={authLabel}>Hisob raqami (20 raqam)</label>
                  <input
                    className={authInput}
                    inputMode="numeric"
                    value={f.bank_account}
                    onChange={(e) =>
                      set('bank_account', digits(e.target.value, 20))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <label className={authLabel}>MFO (5 raqam)</label>
                  <input
                    className={authInput}
                    inputMode="numeric"
                    value={f.bank_mfo}
                    onChange={(e) => set('bank_mfo', digits(e.target.value, 5))}
                  />
                </div>
                <div className="space-y-2">
                  <label className={authLabel}>INN / JŞŞIR</label>
                  <input
                    className={authInput}
                    inputMode="numeric"
                    value={f.bank_inn}
                    onChange={(e) =>
                      set('bank_inn', digits(e.target.value, 14))
                    }
                  />
                </div>
              </div>
            )}
          </div>

          <Button
            type="submit"
            disabled={reg.isPending}
            className="w-full h-14 rounded-2xl bg-black text-white font-black uppercase tracking-widest text-[10px] shadow-xl shadow-black/10 hover:scale-[1.01] active:scale-[0.98] transition-all cursor-pointer"
          >
            {reg.isPending ? (
              <Loader2 className="animate-spin" size={20} />
            ) : (
              'Ariza yuboriş'
            )}
          </Button>

          <p className="text-center text-[10px] font-bold uppercase tracking-widest text-gray-400">
            Hisobingiz bormi?{' '}
            <Link
              href="/uz/login"
              className="text-black hover:underline underline-offset-4"
            >
              Kiriş
            </Link>
          </p>
        </form>
      </div>
    </AuthShell>
  );
}
