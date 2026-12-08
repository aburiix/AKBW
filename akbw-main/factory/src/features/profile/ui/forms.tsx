'use client';

import React, { useRef, useState } from 'react';
import {
  AtSign,
  Building2,
  Camera,
  Truck,
  CreditCard,
  KeyRound,
  Loader2,
  Eye,
  EyeOff,
  CheckCircle2,
} from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/lib/utils';
import {
  useBtsBranches,
  useBtsCities,
  useBtsRegions,
  useChangeLogin,
  useChangePassword,
  useUpdateProfile,
} from '@/features/auth/lib/hooks';
import type {
  FactoryLimits,
  FactoryProfile,
} from '@/shared/config/api/factory/factoryAuth.requests';
import { uploadImageRequest } from '@/shared/config/api/factory/product.requests';
import { toast } from 'sonner';

const label = 'text-[10px] font-black uppercase tracking-widest text-gray-400';
const input =
  'h-12 w-full px-4 rounded-2xl bg-white border border-gray-100 font-bold text-sm focus:ring-4 focus:ring-black/5 focus:border-black outline-none transition-all disabled:bg-gray-50 disabled:text-gray-400';

const PAYMENT_LABEL: Record<FactoryProfile['payment_type'], string> = {
  MONTH: 'Har oy',
  THREEMONTH: 'Har 3 oyda',
  SIXMONTH: 'Har 6 oyda',
  YEAR: 'Yiliga bir marta',
};

/** «30 kunda 1 marta» eslatmasi: keyingi sana yoki hozir mumkin */
export const fmtDay = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
};
export function LimitNote({ next }: { next?: string | null }) {
  return next ? (
    <p className="text-[11px] text-amber-600">
      Keyingi özgartiriş: {fmtDay(next)} dan. Oldinroq kerak bölsa — AKBW admini
      bilan boğlaning.
    </p>
  ) : (
    <p className="text-[11px] text-gray-400">
      30 kunda 1 marta özgartiriş mumkin.
    </p>
  );
}

const digits = (v: string, max: number) => v.replace(/\D/g, '').slice(0, max);

export function Card({
  icon: Icon,
  title,
  hint,
  done,
  children,
}: {
  icon: React.ElementType;
  title: string;
  hint?: string;
  done?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="bg-white rounded-[32px] border border-gray-100 p-6 md:p-8 space-y-6">
      <div className="flex items-start gap-4">
        <div className="w-11 h-11 rounded-2xl bg-black/5 flex items-center justify-center shrink-0">
          <Icon size={20} />
        </div>
        <div className="flex-1">
          <h2 className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
            {title}
            {done === true && (
              <CheckCircle2 size={16} className="text-green-600" />
            )}
            {done === false && (
              <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-600 text-[9px]">
                Töldirilmagan
              </span>
            )}
          </h2>
          {hint && <p className="text-xs text-gray-400 mt-1">{hint}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

export function PasswordInput(
  props: React.InputHTMLAttributes<HTMLInputElement>,
) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        {...props}
        type={show ? 'text' : 'password'}
        className={cn(input, 'pr-12')}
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
  );
}

/**
 * Profilni tahrirlash (akbw.uz «Profilni tahrirlash» kabi): logotip, aloqa, brend haqida — bitta forma.
 * Logotip darhol emas, «Saqlash» bosilganda saqlanadi.
 */
export function EditProfileCard({
  f,
  limits,
  onSaved,
}: {
  f: FactoryProfile;
  limits?: FactoryLimits;
  onSaved?: () => void;
}) {
  const update = useUpdateProfile();
  const [name, setName] = useState(f.name);
  // logotipni birinchi marta qo'yish cheklanmaydi
  const logoLocked = !!f.logo && !!limits?.logo;
  const fileRef = useRef<HTMLInputElement>(null);
  const [logo, setLogo] = useState(f.logo ?? '');
  const [uploading, setUploading] = useState(false);
  const [phone, setPhone] = useState(f.phone);
  const [address, setAddress] = useState(f.address);
  const [description, setDescription] = useState(f.description ?? '');
  const dirty =
    name !== f.name ||
    logo !== (f.logo ?? '') ||
    phone !== f.phone ||
    address !== f.address ||
    description !== (f.description ?? '');

  const pickLogo = async (file?: File) => {
    if (fileRef.current) fileRef.current.value = '';
    if (!file) return;
    if (file.size > 10 * 1024 * 1024)
      return toast.error('Rasm 10 MB dan katta');
    setUploading(true);
    try {
      setLogo(await uploadImageRequest(file));
    } catch (e) {
      const msg = (e as { response?: { data?: { message?: string } } })
        ?.response?.data?.message;
      toast.error(msg || 'Rasmni yuklab bölmadi');
    } finally {
      setUploading(false);
    }
  };

  const save = () => {
    if (phone.replace(/\D/g, '').length < 9)
      return toast.error('Telefon raqamini töliq kiriting');
    if (address.trim().length < 5)
      return toast.error('Manzilni töliqroq yozing');
    if (name.trim().length < 2) return toast.error('Brend nomini yozing');
    const data: Record<string, string> = {};
    if (name.trim() !== f.name) data.name = name.trim();
    if (logo !== (f.logo ?? '')) data.logo = logo;
    if (phone !== f.phone) data.phone = phone.trim();
    if (address !== f.address) data.address = address.trim();
    if (description !== (f.description ?? ''))
      data.description = description.trim();
    update.mutate(data, { onSuccess: () => onSaved?.() });
  };

  return (
    <Card
      icon={Building2}
      title="Brend ma'lumotlari"
      hint="Brend nomi va logotip 30 kunda 1 marta özgaradi. Tezroq kerak bölsa — AKBW admini orqali."
    >
      <div className="flex items-center gap-5">
        <div className="relative size-24 shrink-0 rounded-full p-[2px] bg-[conic-gradient(from_200deg,#c8986a,#efe8db,#6b6e5f,#c8986a)]">
          <div className="w-full h-full rounded-full overflow-hidden bg-[#24180f] grid place-items-center text-[#EFE8DB]">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt="" className="w-full h-full object-cover" />
            ) : (
              <span className="text-4xl font-black">
                {f.name?.[0]?.toUpperCase() ?? 'A'}
              </span>
            )}
            {uploading && (
              <div className="absolute inset-0 rounded-full bg-black/50 grid place-items-center">
                <Loader2 size={22} className="animate-spin text-white" />
              </div>
            )}
          </div>
        </div>
        <div className="space-y-2">
          <p className={label}>Logotip</p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => fileRef.current?.click()}
              disabled={uploading || logoLocked}
              className="h-10 rounded-2xl text-xs font-bold cursor-pointer"
            >
              <Camera size={16} className="mr-2" />
              {logo ? 'Almaştiriş' : 'Yuklaş'}
            </Button>
            {logo && !logoLocked && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => setLogo('')}
                className="h-10 rounded-2xl text-xs font-bold text-red-500 hover:bg-red-50 cursor-pointer"
              >
                Olib tashlaş
              </Button>
            )}
          </div>
          <p className="text-[11px] text-gray-400">
            Kvadrat, kamida 400×400, JPG/PNG/WebP.
          </p>
          {f.logo && <LimitNote next={limits?.logo} />}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          hidden
          onChange={(e) => void pickLogo(e.target.files?.[0])}
        />
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className={label}>Brend nomi</label>
          <input
            className={input}
            value={name}
            maxLength={100}
            disabled={!!limits?.name}
            onChange={(e) => setName(e.target.value)}
          />
          <LimitNote next={limits?.name} />
        </div>
        <div className="space-y-2">
          <label className={label}>Login</label>
          <input className={input} value={f.login} disabled />
          <p className="text-[11px] text-gray-400">
            «Login va parol» bölimida özgaradi.
          </p>
        </div>
        <div className="space-y-2">
          <label className={label}>Telefon</label>
          <input
            className={input}
            inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+998 90 123 45 67"
          />
        </div>
        <div className="space-y-2">
          <label className={label}>Tölov davri</label>
          <input
            className={input}
            value={PAYMENT_LABEL[f.payment_type] ?? f.payment_type}
            disabled
          />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <label className={label}>Manzil</label>
          <input
            className={input}
            value={address}
            maxLength={300}
            onChange={(e) => setAddress(e.target.value)}
          />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <label className={label}>Brend haqida</label>
          <textarea
            className={cn(input, 'h-28 py-3 resize-y font-medium')}
            maxLength={1000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Qisqaça: nima tikasiz, qaysi uslubda, qaçondan beri…"
          />
          <p className="text-[10px] text-gray-400 text-right">
            {description.length}/1000
          </p>
        </div>
      </div>
      <div className="flex justify-end">
        <Button
          onClick={save}
          disabled={!dirty || uploading || update.isPending}
          className="h-12 px-8 rounded-2xl bg-black text-white font-black uppercase tracking-widest text-[10px] cursor-pointer"
        >
          {update.isPending ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            'Saqlaş'
          )}
        </Button>
      </div>
    </Card>
  );
}

export function BtsCard({ f }: { f: FactoryProfile }) {
  const update = useUpdateProfile();
  const [region, setRegion] = useState(f.bts_region_code);
  const [city, setCity] = useState(f.bts_city_code);
  const [branch, setBranch] = useState(f.bts_branch_code);
  const regions = useBtsRegions();
  const cities = useBtsCities(region);
  const branches = useBtsBranches(region, city);
  const selected = branches.data?.find((b) => b.code === branch);
  const dirty =
    branch &&
    (region !== f.bts_region_code ||
      city !== f.bts_city_code ||
      branch !== f.bts_branch_code);
  const sel = cn(input, 'appearance-none cursor-pointer');

  return (
    <Card
      icon={Truck}
      title="BTS jönatiş filiali"
      hint="Buyurtmalarni şu BTS filialiga topşirasiz — yetkaziş narxi şundan hisoblanadi."
      done={!!f.bts_branch_code}
    >
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="space-y-2">
          <label className={label}>Viloyat</label>
          <select
            className={sel}
            value={region}
            onChange={(e) => {
              setRegion(e.target.value);
              setCity('');
              setBranch('');
            }}
          >
            <option value="">
              {regions.isLoading ? 'Yuklanmoqda…' : 'Tanlang'}
            </option>
            {regions.data?.map((r) => (
              <option key={r.code} value={r.code}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <label className={label}>Tuman / şahar</label>
          <select
            className={sel}
            value={city}
            disabled={!region}
            onChange={(e) => {
              setCity(e.target.value);
              setBranch('');
            }}
          >
            <option value="">
              {cities.isLoading ? 'Yuklanmoqda…' : 'Tanlang'}
            </option>
            {cities.data?.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <label className={label}>Filial</label>
          <select
            className={sel}
            value={branch}
            disabled={!city}
            onChange={(e) => setBranch(e.target.value)}
          >
            <option value="">
              {branches.isLoading
                ? 'Yuklanmoqda…'
                : city && !branches.data?.length
                  ? 'Bu tumanda filial yöq'
                  : 'Tanlang'}
            </option>
            {branches.data?.map((b) => (
              <option key={b.code} value={b.code}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      {selected?.address && (
        <p className="text-xs text-gray-500">📍 {selected.address}</p>
      )}
      {(regions.isError || cities.isError || branches.isError) && (
        <p className="text-xs text-red-500">
          BTS röyxatini yuklab bölmadi. Keyinroq qayta uriniş.
        </p>
      )}
      <div className="flex justify-end">
        <Button
          onClick={() =>
            update.mutate({
              bts_region_code: region,
              bts_city_code: city,
              bts_branch_code: branch,
            })
          }
          disabled={!dirty || update.isPending}
          className="h-12 px-8 rounded-2xl bg-black text-white font-black uppercase tracking-widest text-[10px] cursor-pointer"
        >
          {update.isPending ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            'Saqlaş'
          )}
        </Button>
      </div>
    </Card>
  );
}

export function BankCard({ f }: { f: FactoryProfile }) {
  const update = useUpdateProfile();
  const init = {
    bank_name: f.bank_name ?? '',
    bank_account: f.bank_account ?? '',
    bank_mfo: f.bank_mfo ?? '',
    bank_inn: f.bank_inn ?? '',
  };
  const [b, setB] = useState(init);
  const [pw, setPw] = useState('');
  const dirty = (Object.keys(init) as (keyof typeof init)[]).some(
    (k) => b[k] !== init[k],
  );
  const complete = !!(f.bank_account && f.bank_mfo && f.bank_inn);

  const save = () => {
    if (b.bank_account && b.bank_account.length !== 20)
      return toast.error('Hisob raqami 20 ta raqam bölsin');
    if (b.bank_mfo && b.bank_mfo.length !== 5)
      return toast.error('MFO 5 ta raqam bölsin');
    if (b.bank_inn && ![9, 14].includes(b.bank_inn.length))
      return toast.error('INN 9 yoki 14 ta raqam bölsin');
    if (!pw) return toast.error('Joriy parolni kiriting');
    update.mutate(
      { ...b, current_password: pw },
      { onSuccess: () => setPw('') },
    );
  };

  return (
    <Card
      icon={CreditCard}
      title="Bank rekvizitlari"
      hint="Sotuvdan tuşgan pul şu hisobga ötkaziladi. Xavfsizlik uçun özgartiriş joriy parol bilan tasdiqlanadi va AKBW'ga xabar boradi."
      done={complete}
    >
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className={label}>Bank nomi</label>
          <input
            className={input}
            value={b.bank_name}
            maxLength={100}
            onChange={(e) => setB({ ...b, bank_name: e.target.value })}
            placeholder="Masalan: Hamkorbank"
          />
        </div>
        <div className="space-y-2">
          <label className={label}>Hisob raqami (20 raqam)</label>
          <input
            className={input}
            inputMode="numeric"
            value={b.bank_account}
            onChange={(e) =>
              setB({ ...b, bank_account: digits(e.target.value, 20) })
            }
            placeholder="20208000…"
          />
        </div>
        <div className="space-y-2">
          <label className={label}>MFO (5 raqam)</label>
          <input
            className={input}
            inputMode="numeric"
            value={b.bank_mfo}
            onChange={(e) =>
              setB({ ...b, bank_mfo: digits(e.target.value, 5) })
            }
            placeholder="00083"
          />
        </div>
        <div className="space-y-2">
          <label className={label}>INN / JŞŞIR</label>
          <input
            className={input}
            inputMode="numeric"
            value={b.bank_inn}
            onChange={(e) =>
              setB({ ...b, bank_inn: digits(e.target.value, 14) })
            }
            placeholder="9 yoki 14 raqam"
          />
        </div>
      </div>
      {dirty && (
        <div className="grid sm:grid-cols-2 gap-4 items-end rounded-2xl bg-amber-50/60 p-4">
          <div className="space-y-2">
            <label className={label}>Joriy parol</label>
            <PasswordInput
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              autoComplete="current-password"
            />
          </div>
          <p className="text-xs text-amber-700">
            Rekvizitlarni özgartiriş uçun parolingizni kiriting.
          </p>
        </div>
      )}
      <div className="flex justify-end">
        <Button
          onClick={save}
          disabled={!dirty || update.isPending}
          className="h-12 px-8 rounded-2xl bg-black text-white font-black uppercase tracking-widest text-[10px] cursor-pointer"
        >
          {update.isPending ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            'Saqlaş'
          )}
        </Button>
      </div>
    </Card>
  );
}

export function LoginCard({
  f,
  limits,
}: {
  f: FactoryProfile;
  limits?: FactoryLimits;
}) {
  const change = useChangeLogin();
  const [login, setLogin] = useState('');
  const [pw, setPw] = useState('');
  const locked = !!limits?.login;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = login.trim().toLowerCase();
    if (!/^[a-z0-9_.-]{3,32}$/.test(v))
      return toast.error('Login 3–32 belgi: lotin harflari, raqam, _ . -');
    change.mutate(
      { new_login: v, current_password: pw },
      {
        onSuccess: () => {
          setLogin('');
          setPw('');
        },
      },
    );
  };

  return (
    <Card icon={AtSign} title="Login" hint={`Hozirgi login: ${f.login}`}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className={label}>Yangi login</label>
            <input
              className={input}
              value={login}
              maxLength={32}
              autoCapitalize="none"
              autoComplete="username"
              disabled={locked}
              onChange={(e) => setLogin(e.target.value.replace(/\s/g, ''))}
              placeholder="brend_nomi"
            />
          </div>
          <div className="space-y-2">
            <label className={label}>Joriy parol</label>
            <PasswordInput
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              autoComplete="current-password"
              disabled={locked}
            />
          </div>
        </div>
        <LimitNote next={limits?.login} />
        <div className="flex justify-end">
          <Button
            type="submit"
            disabled={locked || change.isPending || !login || !pw}
            className="h-12 px-8 rounded-2xl bg-black text-white font-black uppercase tracking-widest text-[10px] cursor-pointer"
          >
            {change.isPending ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              'Özgartiriş'
            )}
          </Button>
        </div>
      </form>
    </Card>
  );
}

export function PasswordCard({ limits }: { limits?: FactoryLimits }) {
  const change = useChangePassword();
  const locked = !!limits?.password;
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (next.length < 8)
      return toast.error('Yangi parol kamida 8 belgi bölsin');
    if (next !== again) return toast.error('Yangi parollar bir xil emas');
    change.mutate(
      { current_password: cur, new_password: next },
      {
        onSuccess: () => {
          setCur('');
          setNext('');
          setAgain('');
        },
      },
    );
  };

  return (
    <Card
      icon={KeyRound}
      title="Parolni almaştiriş"
      hint="Almaştirgaç boşqa qurilmalardagi kiriş bekor böladi."
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="space-y-2">
            <label className={label}>Joriy parol</label>
            <PasswordInput
              value={cur}
              onChange={(e) => setCur(e.target.value)}
              autoComplete="current-password"
              disabled={locked}
              required
            />
          </div>
          <div className="space-y-2">
            <label className={label}>Yangi parol</label>
            <PasswordInput
              value={next}
              onChange={(e) => setNext(e.target.value)}
              autoComplete="new-password"
              placeholder="Kamida 8 belgi"
              disabled={locked}
              required
            />
          </div>
          <div className="space-y-2">
            <label className={label}>Yangi parol (takror)</label>
            <PasswordInput
              value={again}
              onChange={(e) => setAgain(e.target.value)}
              autoComplete="new-password"
              disabled={locked}
              required
            />
          </div>
        </div>
        <LimitNote next={limits?.password} />
        <div className="flex justify-end">
          <Button
            type="submit"
            disabled={locked || change.isPending || !cur || !next || !again}
            className="h-12 px-8 rounded-2xl bg-black text-white font-black uppercase tracking-widest text-[10px] cursor-pointer"
          >
            {change.isPending ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              'Almaştiriş'
            )}
          </Button>
        </div>
      </form>
    </Card>
  );
}
