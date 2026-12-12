'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronDown, X } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { toast } from '@/shared/ui/toast';
import type {
  FamilyRelation,
  IFamilyMemberInput,
} from '@/shared/config/api/user/user.model';
import { memberAgeGroup } from '@/shared/lib/family';
import { useDeleteMember, useSaveMember } from '../lib/hooks';
import { ageText, type Member } from '../lib/view';

const RELATIONS: FamilyRelation[] = ['SPOUSE', 'CHILD', 'PARENT', 'OTHER'];
const LETTERS = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const INPUT_CSS = [
  '.inp{width:100%;height:46px;padding:0 14px;border-radius:14px;',
  'border:1px solid var(--c-line);background:var(--c-surface-2);',
  'color:var(--c-ivory);font-size:15px;outline:none}',
  '.inp:focus{border-color:var(--c-ivory)}',
].join('');
const num = (s: string) => (s.trim() ? Number(s) : null);
const str = (v: number | null | undefined) => (v ? String(v) : '');

type Form = {
  name: string;
  relation: FamilyRelation | null;
  gender: 'FEMALE' | 'MALE' | null;
  birth_month: string;
  birth_year: string;
  height_cm: string;
  chest_cm: string;
  waist_cm: string;
  hips_cm: string;
  clothing_size: string;
  shoe_size: string;
};

const fromMember = (m?: Member | null): Form => ({
  name: m?.name ?? '',
  relation: m?.relation ?? null,
  gender: m?.gender ?? null,
  birth_month: str(m?.birth_month),
  birth_year: str(m?.birth_year),
  height_cm: str(m?.height_cm),
  chest_cm: str(m?.chest_cm),
  waist_cm: str(m?.waist_cm),
  hips_cm: str(m?.hips_cm),
  clothing_size: m?.clothing_size ?? '',
  shoe_size: m?.shoe_size ?? '',
});

/**
 * Oila a'zosini qo'shish / tahrirlash. member=null — yangi; member.is_self — «Men»:
 * ism, jins va tug'ilgan sana profildan olinadi, faqat o'lchamlar tahrirlanadi.
 */
export function MemberSheet({
  open,
  member,
  onClose,
}: {
  open: boolean;
  member: Member | null;
  onClose: () => void;
}) {
  const t = useTranslations('Family');
  const ta = useTranslations('Audience');
  const save = useSaveMember();
  const del = useDeleteMember();
  const [f, setF] = useState<Form>(fromMember(member));
  const [fold, setFold] = useState(false);
  const self = !!member?.is_self;

  useEffect(() => {
    if (!open) return;
    setF(fromMember(member));
    setFold(
      !!member &&
        !!(member.clothing_size || member.shoe_size || member.chest_cm),
    );
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open, member, onClose]);

  if (!open) return null;
  const set = (k: keyof Form, v: string | null) =>
    setF((p) => ({ ...p, [k]: v }));

  const year = new Date().getFullYear();
  const preview =
    f.birth_year.length === 4 && f.gender
      ? {
          gender: f.gender,
          birth_year: Number(f.birth_year),
          birth_month: num(f.birth_month),
        }
      : null;
  const group = preview ? memberAgeGroup(preview) : null;
  const age = preview ? ageText(preview, t) : null;

  const submit = async () => {
    const measures: IFamilyMemberInput = {
      height_cm: num(f.height_cm),
      chest_cm: num(f.chest_cm),
      waist_cm: num(f.waist_cm),
      hips_cm: num(f.hips_cm),
      clothing_size: f.clothing_size.trim() || null,
      shoe_size: f.shoe_size.trim() || null,
    };
    let data: IFamilyMemberInput;
    if (self) {
      data = {
        ...measures,
        is_self: true,
        name: member!.name || t('me'),
        gender: member!.gender,
      };
    } else {
      const y = Number(f.birth_year);
      if (!f.name.trim() || !f.gender || !(y >= 1920 && y <= year)) {
        toast.error(t('required'));
        return;
      }
      data = {
        ...measures,
        name: f.name.trim(),
        relation: f.relation,
        gender: f.gender,
        birth_year: y,
        birth_month: num(f.birth_month),
      };
    }
    // «Men» birinchi marta — POST (is_self), keyin PUT
    const id = member?.id;
    await save.mutateAsync({
      id,
      data: id ? { ...data, is_self: undefined } : data,
    });
    toast.success(t('saved'));
    onClose();
  };

  const remove = async () => {
    if (
      !member?.id ||
      !window.confirm(t('delete_confirm', { name: member.name }))
    )
      return;
    await del.mutateAsync(member.id);
    onClose();
  };

  const kid = group && group !== 'ADULT';

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end md:items-center justify-center"
      role="dialog"
      aria-modal
    >
      <button
        aria-label="close"
        className="absolute inset-0 bg-black/50 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div className="relative w-full md:max-w-[460px] max-h-[92dvh] overflow-y-auto bg-surface border border-line rounded-t-[28px] md:rounded-[28px] p-5 pb-[calc(20px+env(safe-area-inset-bottom))] md:pb-5 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="serif text-[20px] md:text-[24px] text-ivory">
            {self ? t('me') : member ? member.name : t('new_member')}
          </h2>
          <button
            onClick={onClose}
            aria-label="close"
            className="size-9 rounded-full border border-line-2 grid place-items-center text-ivory/70"
          >
            <X size={16} />
          </button>
        </div>

        {self ? (
          <p className="text-[13px] text-ivory/55 -mt-2">{t('self_hint')}</p>
        ) : (
          <>
            <Field label={`${t('name')} *`}>
              <input
                className="inp"
                value={f.name}
                maxLength={40}
                onChange={(e) => set('name', e.target.value)}
                placeholder="Ali"
              />
            </Field>
            <Field label={t('relation')}>
              <Chips
                items={RELATIONS.map((r) => ({ id: r, title: t(`rel_${r}`) }))}
                value={f.relation}
                onChange={(v) => set('relation', v)}
              />
            </Field>
            <Field label={`${t('gender')} *`}>
              <Chips
                items={(['FEMALE', 'MALE'] as const).map((g) => ({
                  id: g,
                  title: t(`g_${g}`),
                }))}
                value={f.gender}
                onChange={(v) => set('gender', v)}
              />
            </Field>
            <Field label={`${t('birth')} *`}>
              <div className="flex gap-2">
                <select
                  className="inp flex-1"
                  value={f.birth_month}
                  onChange={(e) => set('birth_month', e.target.value)}
                  aria-label={t('month')}
                >
                  <option value="">{t('month')}</option>
                  {Array.from({ length: 12 }, (_, i) => (
                    <option key={i + 1} value={i + 1}>
                      {String(i + 1).padStart(2, '0')}
                    </option>
                  ))}
                </select>
                <input
                  className="inp flex-1"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder={t('year')}
                  value={f.birth_year}
                  onChange={(e) =>
                    set('birth_year', e.target.value.replace(/\D/g, ''))
                  }
                />
              </div>
              {age && group && (
                <span className="text-[12px] text-ivory/55">
                  {t('age_hint', {
                    age,
                    group: ta(`a_${group}`),
                  })}
                </span>
              )}
            </Field>
          </>
        )}

        <Field label={t('height')}>
          <input
            className="inp"
            inputMode="numeric"
            maxLength={3}
            value={f.height_cm}
            onChange={(e) =>
              set('height_cm', e.target.value.replace(/\D/g, ''))
            }
            placeholder="128"
          />
          {kid && (
            <span className="text-[12px] text-ivory/55">
              {t('height_hint')}
            </span>
          )}
        </Field>

        <button
          type="button"
          onClick={() => setFold((v) => !v)}
          className="flex items-center justify-between py-2 border-t border-line text-left"
        >
          <span className="flex flex-col gap-0.5">
            <span className="text-[15px] text-ivory">{t('measures')}</span>
            <span className="text-[12px] text-ivory/50">
              {t('measures_hint')}
            </span>
          </span>
          <ChevronDown
            size={18}
            className={cn(
              'text-ivory/50 transition-transform',
              fold && 'rotate-180',
            )}
          />
        </button>
        {fold && (
          <div className="flex flex-col gap-4 -mt-2">
            <div className="grid grid-cols-3 gap-2">
              {(['chest_cm', 'waist_cm', 'hips_cm'] as const).map((k) => (
                <Field
                  key={k}
                  label={`${t(k.replace('_cm', '') as 'chest')}, ${t('cm')}`}
                >
                  <input
                    className="inp"
                    inputMode="numeric"
                    maxLength={3}
                    value={f[k]}
                    onChange={(e) => set(k, e.target.value.replace(/\D/g, ''))}
                  />
                </Field>
              ))}
            </div>
            <Field label={t('clothing')}>
              <Chips
                items={LETTERS.map((s) => ({ id: s, title: s }))}
                value={f.clothing_size || null}
                onChange={(v) => set('clothing_size', v ?? '')}
              />
            </Field>
            <Field label={t('shoe')}>
              <input
                className="inp"
                inputMode="decimal"
                maxLength={4}
                value={f.shoe_size}
                onChange={(e) =>
                  set('shoe_size', e.target.value.replace(/[^\d.,]/g, ''))
                }
                placeholder="31"
              />
            </Field>
          </div>
        )}

        {member?.measured_by && (
          <span className="w-fit text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-400/15 text-amber-300">
            ✦ {t('measured')}
          </span>
        )}

        <div className="flex gap-2.5 pt-1">
          {member?.id && !self ? (
            <button
              className="pill flex-1 border border-sale text-sale disabled:opacity-50"
              onClick={remove}
              disabled={del.isPending}
            >
              {t('delete')}
            </button>
          ) : (
            <button className="pill pill-ghost flex-1" onClick={onClose}>
              {t('cancel')}
            </button>
          )}
          <button
            className="pill pill-ivory flex-1 disabled:opacity-50"
            onClick={submit}
            disabled={save.isPending}
          >
            {t('save')}
          </button>
        </div>
      </div>
      <style>{INPUT_CSS}</style>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="lbl !text-[11px] md:!text-[10px] text-ivory/55">{label}</span>
      {children}
    </label>
  );
}

function Chips<T extends string>({
  items,
  value,
  onChange,
}: {
  items: { id: T; title: string }[];
  value: T | null;
  onChange: (v: T | null) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((i) => (
        <button
          key={i.id}
          type="button"
          onClick={() => onChange(value === i.id ? null : i.id)}
          className={cn(
            'h-10 px-4 rounded-full border text-[14px] transition-colors',
            value === i.id
              ? 'bg-ivory text-night border-ivory'
              : 'border-line text-ivory hover:bg-surface-2',
          )}
        >
          {i.title}
        </button>
      ))}
    </div>
  );
}
