'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Check, ChevronRight, Plus } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { useUpdateUser } from '@/features/user/lib/hooks';
import { TIERS } from '@/shared/lib/audience';
import { useMembers } from '../lib/hooks';
import { avatarBg, memberSummary, type Member } from '../lib/view';
import { MemberSheet } from './MemberSheet';

const LIMIT = 10;

/** Profil: «Oilam» ro'yxati va «Qaysi narxlar sizga qulay?» */
export function FamilySection() {
  const t = useTranslations('Family');
  const { self, others, budget } = useMembers();
  const [edit, setEdit] = useState<Member | null>(null);
  const [open, setOpen] = useState(false);

  const show = (m: Member | null) => {
    setEdit(m);
    setOpen(true);
  };
  const close = () => setOpen(false);
  const list = self ? [self, ...others] : others;

  return (
    <>
      <section className="mt-6 flex flex-col gap-2.5">
        <span className="lbl text-ivory/50 px-1">{t('title')}</span>
        <div className="bg-surface border border-line rounded-[22px] overflow-hidden divide-y divide-[var(--c-line)]">
          {list.map((m, i) => (
            <button
              key={m.key}
              onClick={() => show(m)}
              className="w-full flex items-center gap-3 px-3.5 min-h-[64px] py-2.5 text-left hover:bg-surface-2 transition-colors"
            >
              <span
                style={{ backgroundImage: avatarBg(i) }}
                className="size-10 shrink-0 rounded-full grid place-items-center serif text-[17px] text-[#1b1714]"
              >
                {(m.name[0] ?? '?').toUpperCase()}
              </span>
              <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                <span className="text-[15px] text-ivory truncate">
                  {m.is_self ? `${t('me')} · ${m.name}` : m.name}
                  {m.measured_by && (
                    <span className="ml-2 text-[11px] md:text-[10px] font-semibold text-amber-300">
                      ✦ AKBW
                    </span>
                  )}
                </span>
                <span className="text-[12.5px] text-ivory/55 truncate">
                  {memberSummary(m, t)}
                </span>
              </span>
              <ChevronRight size={18} className="text-ivory/35 shrink-0" />
            </button>
          ))}
          {others.length < LIMIT && (
            <button
              onClick={() => show(null)}
              className="w-full flex items-center gap-3 px-3.5 h-[58px] text-left hover:bg-surface-2 transition-colors"
            >
              <span className="size-10 shrink-0 rounded-full border border-dashed border-line-2 grid place-items-center text-ivory/70">
                <Plus size={17} />
              </span>
              <span className="flex-1 text-[15px] text-ivory">{t('add')}</span>
            </button>
          )}
        </div>
        {!self && (
          <span className="text-[12px] text-ivory/45 px-1">
            {t('self_need_gender')}
          </span>
        )}
      </section>
      <BudgetPicker value={budget} />
      <MemberSheet open={open} member={edit} onClose={close} />
    </>
  );
}

function BudgetPicker({ value }: { value: string[] }) {
  const t = useTranslations('Family');
  const ta = useTranslations('Audience');
  const update = useUpdateUser();
  const [local, setLocal] = useState<string[] | null>(null);
  const cur = local ?? value;

  const toggle = (tier: string) => {
    const id = tier.toUpperCase();
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    setLocal(next);
    update.mutate(
      { budget_tiers: next as ('BUDGET' | 'MID' | 'PREMIUM')[] },
      { onSettled: () => setLocal(null) },
    );
  };

  return (
    <section className="mt-6 flex flex-col gap-2.5">
      <span className="lbl text-ivory/50 px-1">{t('budget_title')}</span>
      <div className="grid grid-cols-3 gap-2">
        {TIERS.map((tier) => {
          const on = cur.includes(tier.toUpperCase());
          return (
            <button
              key={tier}
              onClick={() => toggle(tier)}
              aria-pressed={on}
              className={cn(
                'relative rounded-[18px] border px-3 pt-5 pb-3.5 flex flex-col items-start gap-1 text-left transition-colors',
                on
                  ? 'border-ivory bg-surface-2'
                  : 'border-line bg-surface hover:bg-surface-2',
                tier === 'premium' && on && 'border-star',
              )}
            >
              {on && (
                <Check
                  size={14}
                  className={cn(
                    'absolute top-2 right-2.5',
                    tier === 'premium' ? 'text-star' : 'text-ivory',
                  )}
                />
              )}
              <span
                className={cn(
                  'text-[14.5px] font-medium',
                  tier === 'premium' ? 'text-star' : 'text-ivory',
                )}
              >
                {ta(`tier_${tier}`)}
              </span>
              <span className="text-[11.5px] text-ivory/50">
                {ta(`tier_${tier}_sub`)}
              </span>
            </button>
          );
        })}
      </div>
      <span className="text-[12px] text-ivory/45 px-1">{t('budget_hint')}</span>
    </section>
  );
}
