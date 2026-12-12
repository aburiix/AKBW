'use client';

import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ImageUp, Info, Loader2, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/shared/lib/utils';
import { extractError } from '@/shared/lib/extractError';
import { can } from '@/shared/lib/access';
import { useAdminMe } from '@/widgets/header/lib/hooks';
import {
  getHomeIntro,
  setHomeIntro,
  uploadHomeIntroImage,
  type IHomeIntro,
  type IHomeIntroLang,
  type IntroLang,
} from '@/shared/config/api/site-content/siteContent.request';

const LANGS: { key: IntroLang; label: string }[] = [
  { key: 'uz', label: "O'zbekça" },
  { key: 'ru', label: 'Русский' },
  { key: 'en', label: 'English' },
];

/** Sayt va ilovadagi standart matn — maydon bo'sh qolsa shu ko'rinadi */
/** Standart juftlik rasmi (saytdagi) */
const DEFAULT_IMAGE = 'https://akbw.uz/assets/welcome-right.png';

const DEFAULTS: Omit<IHomeIntro, 'image'> = {
  uz: {
    kicker: 'AKBW haqida',
    title: 'Kiyim-keçak uçun bitta platforma',
    text: 'AKBW — Özbekistondagi kiyim-keçak marketpleysi. Bu yerda turli brendlar va dökonlar öz kiyimlarini sotadi: siz ularni bir joyda körib, solishtirib, bitta savat orqali buyurtma qilasiz.',
    points: [
      'Turli brendlar — bir joyda',
      'Yoşingiz va didingizga mos tavsiyalar',
      'Bitta savat, bitta buyurtma',
    ],
  },
  ru: {
    kicker: 'Об AKBW',
    title: 'Одна платформа для одежды',
    text: 'AKBW — маркетплейс одежды в Узбекистане. Здесь разные бренды и магазины продают свою одежду: вы смотрите и сравниваете их в одном месте и оформляете заказ через одну корзину.',
    points: [
      'Разные бренды — в одном месте',
      'Подборки под ваш возраст и вкус',
      'Одна корзина — один заказ',
    ],
  },
  en: {
    kicker: 'About AKBW',
    title: 'One platform for clothing',
    text: 'AKBW is a clothing marketplace in Uzbekistan. Different brands and stores sell their clothes here: you browse and compare them in one place and order through a single cart.',
    points: [
      'Many brands — in one place',
      'Picks for your age and taste',
      'One cart, one order',
    ],
  },
};

const EMPTY: IHomeIntro = {
  image: '',
  uz: { kicker: '', title: '', text: '', points: ['', '', ''] },
  ru: { kicker: '', title: '', text: '', points: ['', '', ''] },
  en: { kicker: '', title: '', text: '', points: ['', '', ''] },
};

export default function HomeIntroEditor() {
  const qc = useQueryClient();
  const { data: me } = useAdminMe();
  const editable = can(me?.admin, 'content', 'edit');
  const { data, isLoading } = useQuery({
    queryKey: ['home-intro'],
    queryFn: getHomeIntro,
  });
  const [lang, setLang] = React.useState<IntroLang>('uz');
  const [draft, setDraft] = React.useState<IHomeIntro>(EMPTY);
  React.useEffect(() => {
    if (data?.data) setDraft(data.data);
  }, [data]);

  const save = useMutation({
    mutationFn: setHomeIntro,
    onSuccess: (r) => {
      setDraft(r.data);
      qc.setQueryData(['home-intro'], (old: typeof data) =>
        old ? { ...old, data: r.data } : old,
      );
      toast.success('Saqlandi — sayt va ilovada 1 daqiqa içida yangilanadi');
    },
    onError: (e) => toast.error(extractError(e) || 'Saqlab bölmadi'),
  });

  const fileRef = React.useRef<HTMLInputElement>(null);
  const applyImage = (r: { data: IHomeIntro }) => {
    setDraft((d) => ({ ...d, image: r.data.image }));
    qc.setQueryData(['home-intro'], (old: typeof data) =>
      old ? { ...old, data: { ...old.data, image: r.data.image } } : old,
    );
  };
  const upload = useMutation({
    mutationFn: uploadHomeIntroImage,
    onSuccess: (r) => {
      applyImage(r);
      toast.success(
        'Rasm yangilandi — sayt va ilovada 1 daqiqa içida körinadi',
      );
    },
    onError: (e) => toast.error(extractError(e) || 'Rasmni yuklab bölmadi'),
  });
  const resetImage = useMutation({
    mutationFn: () => setHomeIntro({ ...data!.data, image: '' }),
    onSuccess: (r) => {
      applyImage(r);
      toast.success('Standart rasm qaytarildi');
    },
    onError: (e) => toast.error(extractError(e) || 'Saqlab bölmadi'),
  });
  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.type !== 'image/png' || !/\.png$/i.test(file.name))
      return toast.error('Faqat PNG rasm yuklang (fonsiz)');
    if (file.size > 8 * 1024 * 1024)
      return toast.error("Rasm juda katta (eng ko'pi 8 MB)");
    upload.mutate(file);
  };

  if (isLoading || !data)
    return (
      <div className="p-8 font-black uppercase tracking-widest text-xs text-gray-400">
        Yuklanmoqda...
      </div>
    );

  const limits = data.limits;
  const cur = draft[lang];
  const def = DEFAULTS[lang];
  const changed = JSON.stringify(draft) !== JSON.stringify(data.data);
  const set = (patch: Partial<IHomeIntroLang>) =>
    setDraft((d) => ({ ...d, [lang]: { ...d[lang], ...patch } }));
  const setPoint = (i: number, v: string) =>
    set({
      points: cur.points.map((p, k) => (k === i ? v : p)) as [
        string,
        string,
        string,
      ],
    });

  const field =
    'w-full rounded-xl bg-gray-50 border border-transparent focus:border-gray-300 focus:bg-white outline-none px-4 py-3 text-sm font-semibold placeholder:text-gray-400 placeholder:font-normal disabled:opacity-60';
  const lbl =
    'flex justify-between text-[10px] font-black uppercase tracking-widest text-gray-400 mb-2';
  const Count = ({ v, max }: { v: string; max: number }) => (
    <span className={cn(v.length > max * 0.9 && 'text-amber-600')}>
      {v.length}/{max}
    </span>
  );

  return (
    <div className="space-y-5 max-w-[860px]">
      <div>
        <h1 className="text-2xl font-black tracking-tight flex items-center gap-2">
          <Info size={22} /> AKBW haqida
        </h1>
        <p className="text-sm text-mute2 mt-1">
          Sayt va ilova bosh sahifasidagi birinçi panel: sarlavha, matn va 3 ta
          band.
        </p>
      </div>

      <div className="flex gap-3 rounded-[24px] bg-blue-50 border border-blue-100 p-5 text-sm text-blue-800">
        <Info size={18} className="shrink-0 mt-0.5" />
        <p>
          Bo&apos;sh qoldirilgan maydon o&apos;rniga standart matn
          ko&apos;rinadi (u kulrang bilan yozilgan). Har bir tilni alohida
          to&apos;ldiring. Saqlangach, sayt va ilovada 1 daqiqa içida
          yangilanadi.
        </p>
      </div>

      <div className="bg-white rounded-[32px] border border-gray-100 shadow-sm p-5 md:p-7 flex flex-col sm:flex-row gap-5 sm:items-center">
        <div className="relative w-[150px] h-[200px] shrink-0 rounded-[20px] overflow-hidden bg-[radial-gradient(70%_70%_at_70%_30%,#6e4a2e,#24180f_60%,#120d09)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={draft.image || DEFAULT_IMAGE}
            alt=""
            className="absolute inset-0 w-full h-full object-contain object-bottom"
          />
        </div>
        <div className="space-y-3 min-w-0">
          <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">
            Juftlik rasmi {draft.image ? '· yangi' : '· standart'}
          </p>
          <p className="text-sm text-gray-600 leading-relaxed">
            Faqat <b>PNG, fonsiz</b> (şaffof fon) rasm, kamida 300px, eng
            ko&apos;pi 8 MB. Rasm atrofidagi bo&apos;sh joy avtomatik qirqiladi
            va eski juftlik ölçamida joylanadi.
          </p>
          {editable && (
            <div className="flex flex-wrap gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/png,.png"
                className="hidden"
                onChange={onPick}
              />
              <button
                type="button"
                disabled={upload.isPending}
                onClick={() => fileRef.current?.click()}
                className="h-11 px-5 rounded-xl bg-black text-white text-xs font-black uppercase tracking-wider flex items-center gap-2 disabled:opacity-40 cursor-pointer"
              >
                {upload.isPending ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <ImageUp size={14} />
                )}
                Yangi rasm yuklash
              </button>
              {draft.image && (
                <button
                  type="button"
                  disabled={resetImage.isPending}
                  onClick={() => resetImage.mutate()}
                  className="h-11 px-5 rounded-xl border border-gray-200 text-xs font-black uppercase tracking-wider flex items-center gap-2 disabled:opacity-40 cursor-pointer"
                >
                  <RotateCcw size={14} /> Standart rasm
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="bg-white rounded-[32px] border border-gray-100 shadow-sm p-5 md:p-7 space-y-5">
        <div className="flex gap-1 p-1 bg-gray-100 rounded-xl w-fit">
          {LANGS.map((l) => (
            <button
              key={l.key}
              type="button"
              onClick={() => setLang(l.key)}
              className={cn(
                'px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wider cursor-pointer',
                lang === l.key ? 'bg-black text-white' : 'text-gray-500',
              )}
            >
              {l.label}
            </button>
          ))}
        </div>

        <div>
          <label className={lbl}>
            Kiçik sarlavha <Count v={cur.kicker} max={limits.kicker} />
          </label>
          <input
            className={field}
            value={cur.kicker}
            maxLength={limits.kicker}
            placeholder={def.kicker}
            disabled={!editable}
            onChange={(e) => set({ kicker: e.target.value })}
          />
        </div>
        <div>
          <label className={lbl}>
            Sarlavha <Count v={cur.title} max={limits.title} />
          </label>
          <input
            className={cn(field, 'text-base')}
            value={cur.title}
            maxLength={limits.title}
            placeholder={def.title}
            disabled={!editable}
            onChange={(e) => set({ title: e.target.value })}
          />
        </div>
        <div>
          <label className={lbl}>
            Matn <Count v={cur.text} max={limits.text} />
          </label>
          <textarea
            className={cn(field, 'min-h-[120px] resize-y leading-relaxed')}
            value={cur.text}
            maxLength={limits.text}
            placeholder={def.text}
            disabled={!editable}
            onChange={(e) => set({ text: e.target.value })}
          />
        </div>
        <div className="space-y-2">
          <label className={lbl}>Bandlar (3 ta)</label>
          {cur.points.map((p, i) => (
            <input
              key={i}
              className={field}
              value={p}
              maxLength={limits.point}
              placeholder={def.points[i]}
              disabled={!editable}
              onChange={(e) => setPoint(i, e.target.value)}
            />
          ))}
        </div>

        {/* Kiçik ko'rinish — saytdagi panel ranglarida */}
        <div className="rounded-[24px] p-6 bg-[radial-gradient(70%_70%_at_70%_30%,#6e4a2e,#24180f_60%,#120d09)] text-[#efe8db] space-y-3">
          <p className="text-[10px] uppercase tracking-[0.22em] text-[#efe8db]/60">
            {cur.kicker || def.kicker}
          </p>
          <p className="text-2xl font-black leading-tight">
            {cur.title || def.title}
          </p>
          <p className="text-sm text-[#efe8db]/60 leading-relaxed">
            {cur.text || def.text}
          </p>
          <ul className="space-y-1.5 text-sm text-[#efe8db]/85">
            {cur.points.map((p, i) => (
              <li key={i}>✦ {p || def.points[i]}</li>
            ))}
          </ul>
        </div>

        {editable ? (
          <div className="flex flex-wrap gap-3 justify-end">
            <button
              type="button"
              onClick={() => setDraft((d) => ({ ...d, [lang]: EMPTY[lang] }))}
              className="h-11 px-5 rounded-xl border border-gray-200 text-xs font-black uppercase tracking-wider flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw size={14} /> Standart matnga qaytariş
            </button>
            <button
              type="button"
              disabled={!changed || save.isPending}
              onClick={() => save.mutate(draft)}
              className="h-11 px-6 rounded-xl bg-black text-white text-xs font-black uppercase tracking-wider flex items-center gap-2 disabled:opacity-40 cursor-pointer"
            >
              {save.isPending && <Loader2 size={14} className="animate-spin" />}
              Saqlash
            </button>
          </div>
        ) : (
          <p className="text-xs text-gray-400 text-right">
            Sizda faqat köriş huquqi bor.
          </p>
        )}
      </div>
    </div>
  );
}
