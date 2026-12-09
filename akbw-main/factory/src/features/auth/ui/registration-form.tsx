'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Loader2, CheckCircle2, AlertCircle, ChevronDown } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/lib/utils';
import { useRegisterFactory } from '../lib/hooks';
import AuthShell, { authInput, authLabel } from './auth-shell';
import { OFERTA_VERSION } from '@/features/legal/oferta-content';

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

type LegalType = 'MCHJ' | 'YATT' | 'JISMONIY';

/** Faoliyat şakli böyiça forma: har biriga öz maydonlari */
const LEGAL: Record<
  LegalType,
  {
    title: string;
    sub: string;
    nameLabel: string;
    namePh: string;
    taxLabel: string;
    taxLens: number[];
  }
> = {
  MCHJ: {
    title: 'MÇJ',
    sub: 'Yuridik şaxs',
    nameLabel: 'Korxonaning rasmiy nomi *',
    namePh: '«Zarina Style» MÇJ',
    taxLabel: 'Korxona STIR i (9 raqam) *',
    taxLens: [9],
  },
  YATT: {
    title: 'YATT',
    sub: 'Yakka tartibdagi tadbirkor',
    nameLabel: 'Tadbirkorning F.I.Ş. *',
    namePh: 'Karimova Zarina Akmalovna',
    taxLabel: 'STIR (9) yoki JŞŞIR (14 raqam) *',
    taxLens: [9, 14],
  },
  JISMONIY: {
    title: 'Jismoniy şaxs',
    sub: 'Özini özi band qilgan',
    nameLabel: 'F.I.Ş. (pasportdagidek) *',
    namePh: 'Karimova Zarina Akmalovna',
    taxLabel: 'JŞŞIR (14 raqam, pasportda) *',
    taxLens: [14],
  },
};

interface Form {
  legal_type: LegalType | '';
  legal_name: string;
  director_name: string;
  tax_id: string;
  passport: string;
  name: string;
  phone: string;
  address: string;
  bank_name: string;
  bank_account: string;
  bank_mfo: string;
}

function check(f: Form): string | null {
  if (!f.legal_type)
    return 'Faoliyat şaklini tanlang: MÇJ, YATT yoki jismoniy şaxs';
  const L = LEGAL[f.legal_type];
  if (f.legal_name.trim().length < 3)
    return f.legal_type === 'MCHJ'
      ? 'Korxonaning rasmiy nomini yozing'
      : 'F.I.Ş. ni töliq yozing';
  if (f.legal_type === 'MCHJ' && f.director_name.trim().length < 5)
    return 'Direktor F.I.Ş. ni töliq yozing';
  if (f.legal_type === 'JISMONIY' && !/^[A-Z]{2}\d{7}$/.test(f.passport))
    return 'Pasport seriya va raqami: 2 ta harf va 7 ta raqam (AA1234567)';
  if (!L.taxLens.includes(f.tax_id.length))
    return f.legal_type === 'MCHJ'
      ? 'STIR 9 ta raqam bölsin'
      : f.legal_type === 'YATT'
        ? 'STIR 9 yoki JŞŞIR 14 ta raqam bölsin'
        : 'JŞŞIR 14 ta raqam bölsin';
  if (f.name.trim().length < 2) return 'Brend nomini yozing';
  if (f.phone.replace(/\D/g, '').length !== 12)
    return 'Telefon raqamini töliq kiriting: +998 XX XXX XX XX';
  if (f.address.trim().length < 5) return 'Manzilni töliqroq yozing';
  if (f.bank_account && f.bank_account.length !== 20)
    return 'Hisob raqami 20 ta raqam bölsin';
  if (f.bank_mfo && f.bank_mfo.length !== 5) return 'MFO 5 ta raqam bölsin';
  return null;
}

export default function RegistrationForm() {
  const [f, setF] = useState<Form>({
    legal_type: '',
    legal_name: '',
    director_name: '',
    tax_id: '',
    passport: '',
    name: '',
    phone: '+998 ',
    address: '',
    bank_name: '',
    bank_account: '',
    bank_mfo: '',
  });
  const [bankOpen, setBankOpen] = useState(false);
  const [agree, setAgree] = useState(false);
  const [pdAgree, setPdAgree] = useState(false);
  const [selfEmp, setSelfEmp] = useState(false);
  const [passAgree, setPassAgree] = useState(false);
  const [localErr, setLocalErr] = useState<string | null>(null);
  const reg = useRegisterFactory();
  const set = (k: keyof Form, v: string) => setF((s) => ({ ...s, [k]: v }));
  const L = f.legal_type ? LEGAL[f.legal_type] : null;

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
    const err =
      check(f) ||
      (f.legal_type === 'JISMONIY' && !passAgree
        ? "Pasport ma'lumotlaringizni yiğiş va qayta işlaşga rozilik bering"
        : null) ||
      (f.legal_type === 'JISMONIY' && !selfEmp
        ? 'Sotiş uçun Soliq ilovasida «özini özi band qilgan» sifatida röyxatdan öting va buni belgilang'
        : null) ||
      (pdAgree
        ? null
        : "Şaxsga doir ma'lumotlaringizni qayta işlaşga rozilik bering") ||
      (agree
        ? null
        : 'Hamkorlik şartlari bilan tanişib, rozilik belgisini qöying');
    setLocalErr(err);
    if (err) return;
    reg.mutate({
      ...f,
      legal_type: f.legal_type as LegalType,
      legal_name: f.legal_name.trim(),
      director_name:
        f.legal_type === 'MCHJ' ? f.director_name.trim() : undefined,
      passport: f.legal_type === 'JISMONIY' ? f.passport : undefined,
      self_employed: f.legal_type === 'JISMONIY' ? selfEmp : undefined,
      accept_passport: f.legal_type === 'JISMONIY' ? passAgree : undefined,
      accept_pd: true,
      accept_terms: true,
      terms_version: OFERTA_VERSION,
      name: f.name.trim(),
      address: f.address.trim(),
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
            Admin tasdiqlagaç login va parol{' '}
            <b className="text-black">{f.phone}</b> raqamiga SMS bölib keladi.
          </p>
          <ol className="mt-8 space-y-4">
            {[
              [
                'Admin arizani körib çiqadi',
                'Kerak bölsa, siz bilan telefon orqali boğlanadi.',
              ],
              [
                'SMS da login va parol keladi',
                'hamkor.akbw.uz ga kirib, ularni terib tizimga kirasiz.',
              ],
              [
                'Profilda verifikatsiyadan ötasiz',
                'AKBW bilan şartnomani Didox orqali ERI kalitingiz bilan imzolaysiz.',
              ],
              [
                'Mahsulot qöşasiz va sotasiz',
                'Şartnoma imzolangaç mahsulotlaringiz sotuvga çiqadi.',
              ],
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
          {/* 1-qadam: faoliyat şakli — qolgan maydonlar şunga qarab */}
          <div className="space-y-2">
            <label className={authLabel}>
              Faoliyatingiz qanday yuritiladi? *
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(LEGAL) as LegalType[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setF((s) => ({ ...s, legal_type: k, tax_id: '' }));
                    setLocalErr(null);
                  }}
                  className={cn(
                    'rounded-2xl border p-3 text-left transition-all cursor-pointer',
                    f.legal_type === k
                      ? 'border-black bg-black text-white'
                      : 'border-gray-200 hover:border-gray-400',
                  )}
                >
                  <span className="block text-sm font-black">
                    {LEGAL[k].title}
                  </span>
                  <span
                    className={cn(
                      'block text-[10px] mt-0.5 leading-tight',
                      f.legal_type === k ? 'text-white/70' : 'text-gray-400',
                    )}
                  >
                    {LEGAL[k].sub}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {L && (
            <div className="grid sm:grid-cols-2 gap-5">
              <div className="space-y-2 sm:col-span-2">
                <label className={authLabel}>{L.nameLabel}</label>
                <input
                  className={authInput}
                  value={f.legal_name}
                  maxLength={200}
                  onChange={(e) => set('legal_name', e.target.value)}
                  placeholder={L.namePh}
                />
              </div>
              {f.legal_type === 'MCHJ' && (
                <div className="space-y-2">
                  <label className={authLabel}>Direktor F.I.Ş. *</label>
                  <input
                    className={authInput}
                    value={f.director_name}
                    maxLength={200}
                    onChange={(e) => set('director_name', e.target.value)}
                    placeholder="Şartnomani imzolaydi"
                  />
                </div>
              )}
              <div
                className={cn(
                  'space-y-2',
                  f.legal_type !== 'MCHJ' && 'sm:col-span-2',
                )}
              >
                <label className={authLabel}>{L.taxLabel}</label>
                <input
                  className={authInput}
                  inputMode="numeric"
                  value={f.tax_id}
                  onChange={(e) =>
                    set(
                      'tax_id',
                      digits(e.target.value, Math.max(...L.taxLens)),
                    )
                  }
                />
              </div>
              {f.legal_type === 'JISMONIY' && (
                <>
                  <div className="space-y-2 sm:col-span-2">
                    <label className={authLabel}>
                      Pasport seriya va raqami *
                    </label>
                    <input
                      className={authInput}
                      value={f.passport}
                      autoComplete="off"
                      onChange={(e) =>
                        set(
                          'passport',
                          e.target.value
                            .toUpperCase()
                            .replace(/[^A-Z0-9]/g, '')
                            .slice(0, 9),
                        )
                      }
                      placeholder="AA1234567"
                    />
                    {/* Pasportga ALOHIDA rozilik — qonun talabi; belgisiz ariza ketmaydi */}
                    <label
                      className={cn(
                        'mt-2 flex items-start gap-3 cursor-pointer select-none rounded-2xl border p-3.5 transition-colors',
                        passAgree
                          ? 'border-green-200 bg-green-50'
                          : 'border-gray-200 bg-gray-50',
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={passAgree}
                        onChange={(e) => {
                          setPassAgree(e.target.checked);
                          if (e.target.checked) setLocalErr(null);
                        }}
                        className="mt-0.5 size-5 shrink-0 accent-black cursor-pointer"
                      />
                      <span className="text-xs text-gray-700 leading-relaxed">
                        <b className="text-black">
                          Pasport ma&apos;lumotlarimni yiğişga alohida rozilik
                          bildiraman *
                        </b>
                        <br />
                        Pasport seriya va raqamim faqat şaxsimni tasdiqlaş va
                        AKBW bilan şartnoma tuziş uçun şifrlangan holda
                        saqlanadi, xaridorlarga körsatilmaydi va uçinçi
                        şaxslarga faqat qonunda nazarda tutilgan hollarda
                        beriladi. Rozilikni istalgan vaqtda qaytarib olişim
                        mumkin.
                      </span>
                    </label>
                  </div>
                  <p className="sm:col-span-2 text-xs text-gray-500 leading-relaxed -mt-1">
                    Huquqiy hujjatingiz yöqligi uçun pasportingiz bilan
                    röyxatdan ötasiz. Pasport ma&apos;lumotlari şifrlangan holda
                    saqlanadi va faqat AKBW adminiga körinadi, xaridorlarga
                    körsatilmaydi. Mahsulotlaringizda «Jismoniy şaxs» belgisi
                    turadi.
                  </p>
                  {/* Qonuniy savdo: jismoniy şaxs faqat «özini özi band qilgan» maqomi bilan */}
                  <label className="sm:col-span-2 flex items-start gap-3 cursor-pointer select-none rounded-2xl bg-amber-50 p-3.5">
                    <input
                      type="checkbox"
                      checked={selfEmp}
                      onChange={(e) => {
                        setSelfEmp(e.target.checked);
                        if (e.target.checked) setLocalErr(null);
                      }}
                      className="mt-0.5 size-5 shrink-0 accent-black cursor-pointer"
                    />
                    <span className="text-xs text-gray-700 leading-relaxed">
                      <b className="text-black">
                        Soliq ilovasida (my.soliq.uz) «özini özi band qilgan»
                        sifatida röyxatdan ötganman *
                      </b>
                      <br />
                      Bu bepul va bir neça daqiqa oladi. Usiz jismoniy şaxs
                      tovar sota olmaydi. Admin maqomingizni JŞŞIR böyiça
                      tekşiradi.
                    </span>
                  </label>
                </>
              )}
            </div>
          )}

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

          <p className="text-xs text-gray-500 leading-relaxed -mt-1">
            Login va parolni özingiz tanlamaysiz: admin arizani tasdiqlagaç ular
            şu telefon raqamiga <b className="text-black">SMS</b> bölib keladi.
          </p>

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
              </div>
            )}
          </div>

          {/* Şaxsga doir ma'lumotlarga alohida rozilik (qonun talabi) */}
          <label className="flex items-start gap-3 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={pdAgree}
              onChange={(e) => {
                setPdAgree(e.target.checked);
                if (e.target.checked) setLocalErr(null);
              }}
              className="mt-0.5 size-5 shrink-0 accent-black cursor-pointer"
            />
            <span className="text-xs text-gray-500 leading-relaxed">
              Arizada körsatgan{' '}
              <Link
                href="/uz/oferta#h-pd"
                target="_blank"
                className="text-black underline decoration-1 underline-offset-4 hover:decoration-2"
              >
                şaxsga doir ma&apos;lumotlarimni
              </Link>{' '}
              (F.I.Ş., telefon, STIR/JŞŞIR, pasport, bank rekvizitlari) AKBW
              hamkorlikni rasmiylaştiriş va şartnoma tuziş maqsadida qayta
              işlaşiga roziman.
            </span>
          </label>

          {/* Oferta akseptı (şartlarning 3-bölimi): belgisiz ariza yuborilmaydi */}
          <label className="flex items-start gap-3 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={agree}
              onChange={(e) => {
                setAgree(e.target.checked);
                if (e.target.checked) setLocalErr(null);
              }}
              className="mt-0.5 size-5 shrink-0 accent-black cursor-pointer"
            />
            <span className="text-xs text-gray-500 leading-relaxed">
              AKBW{' '}
              <Link
                href="/uz/oferta"
                target="_blank"
                className="text-black underline decoration-1 underline-offset-4 hover:decoration-2"
              >
                hamkorlik şartlari (ommaviy oferta)
              </Link>{' '}
              va{' '}
              <Link
                href="/uz/oferta#h-pd"
                target="_blank"
                className="text-black underline decoration-1 underline-offset-4 hover:decoration-2"
              >
                maxfiylik siyosati
              </Link>{' '}
              bilan tanişdim va roziman. Komissiya — sotuvning 5%i; savdo AKBW
              bilan şartnoma Didox orqali imzolangaç boşlanadi.
            </span>
          </label>

          <Button
            type="submit"
            disabled={
              reg.isPending ||
              !agree ||
              !pdAgree ||
              (f.legal_type === 'JISMONIY' && (!passAgree || !selfEmp))
            }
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
              className="text-black underline decoration-1 underline-offset-4 hover:decoration-2"
            >
              Kiriş
            </Link>
          </p>
        </form>
      </div>
    </AuthShell>
  );
}
