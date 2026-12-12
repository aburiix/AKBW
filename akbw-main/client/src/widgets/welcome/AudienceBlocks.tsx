'use client';

import { ArrowRight, ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/shared/config/i18n/navigation';
import { FadeUp } from '@/shared/ui/animations';
import { cn } from '@/shared/lib/utils';

/** «Kim uçun?» doiralari — har biri katalogni shu filtr bilan ochadi */
const WHO_CIRCLES = [
  {
    key: 'women',
    href: '/filters?who=women',
    sub: null,
    bg: 'radial-gradient(80% 80% at 35% 30%, #E2B4A2, #A87664 60%, #5A3A30)',
  },
  {
    key: 'men',
    href: '/filters?who=men',
    sub: null,
    bg: 'radial-gradient(80% 80% at 35% 30%, #55524E, #2A2826 60%, #141312)',
  },
  {
    key: 'kids',
    href: '/filters?who=kids',
    sub: 'kids_range',
    bg: 'radial-gradient(80% 80% at 35% 30%, #F1DC9C, #C9AC62 60%, #7A6532)',
  },
  {
    key: 'teen',
    href: '/filters?who=kids&age=teen',
    sub: 'teen_range',
    bg: 'radial-gradient(80% 80% at 35% 30%, #B9C9DD, #7F94AE 60%, #44536A)',
  },
  {
    key: 'baby',
    href: '/filters?who=baby',
    sub: 'baby_range',
    bg: 'radial-gradient(80% 80% at 35% 30%, #FBF6EC, #DCD3C2 60%, #9C937F)',
  },
] as const;

const BUDGETS = ['budget', 'mid', 'premium'] as const;

export default function AudienceBlocks() {
  const t = useTranslations('Audience');

  return (
    <>
      {/* ---------- Kim uçun? ---------- */}
      <section className="pt-8 md:pt-20">
        <FadeUp>
          <div className="flex items-end justify-between gap-4 mb-5 md:mb-7">
            <div>
              <span className="lbl text-ivory/50 block mb-1.5 md:mb-2.5">
                {t('home_who_kicker')}
              </span>
              <h2 className="serif text-[24px] md:text-[clamp(28px,3.2vw,44px)] leading-[1.05] text-ivory">
                {t('home_who_title')}
              </h2>
            </div>
            <Link href="/filters" className="pill pill-ghost pill-sm">
              {t('catalog')} <ArrowRight size={14} />
            </Link>
          </div>
        </FadeUp>
        <div className="flex md:grid md:grid-cols-5 gap-3 md:gap-6 overflow-x-auto md:overflow-visible no-scrollbar snap-x -mx-4 px-4 md:mx-0 md:px-0">
          {WHO_CIRCLES.map((w) => (
            <Link
              key={w.key}
              href={w.href}
              className="group snap-start shrink-0 w-[20%] min-w-[68px] md:w-auto flex flex-col items-center gap-2 md:gap-3.5"
            >
              <span
                style={{ backgroundImage: w.bg }}
                className="block w-full max-w-[150px] aspect-square rounded-full border border-line shadow-[inset_0_-12px_30px_rgba(0,0,0,0.25)] transition-transform duration-500 group-hover:-translate-y-1 group-hover:scale-[1.02]"
              />
              <span className="flex flex-col items-center gap-0.5 text-center">
                <span className="serif text-[14px] md:text-[20px] leading-none text-ivory">
                  {t(w.key)}
                </span>
                {w.sub && (
                  <span className="text-[12px] text-ivory/45">
                    {t(w.sub)}
                  </span>
                )}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* ---------- Byudjet böyiça ---------- */}
      <section className="pt-8 md:pt-20">
        <FadeUp>
          <div className="mb-5 md:mb-7">
            <span className="lbl text-ivory/50 block mb-1.5 md:mb-2.5">
              {t('home_budget_kicker')}
            </span>
            <h2 className="serif text-[24px] md:text-[clamp(28px,3.2vw,44px)] leading-[1.05] text-ivory">
              {t('home_budget_title')}
            </h2>
          </div>
        </FadeUp>
        <div className="grid md:grid-cols-3 gap-2.5 md:gap-3.5">
          {BUDGETS.map((b) => {
            const premium = b === 'premium';
            return (
              <Link
                key={b}
                href={`/filters?tier=${b}`}
                className={cn(
                  'group relative overflow-hidden rounded-[20px] md:rounded-[24px] border p-4 md:p-7 flex md:flex-col md:min-h-[210px] items-center md:items-stretch justify-between gap-3 md:gap-4 transition-all hover:-translate-y-0.5',
                  premium
                    ? 'border-star/35 bg-[radial-gradient(90%_120%_at_85%_0%,#7a5a33,#2b1f13_60%,#15100a)]'
                    : 'border-line bg-surface hover:border-line-2',
                )}
              >
                <span className="flex flex-col gap-1.5 md:gap-2.5 min-w-0">
                  <span
                    className={cn(
                      'hidden md:block lbl !text-[11px] md:!text-[10px]',
                      premium ? 'text-star/80' : 'text-ivory/45',
                    )}
                  >
                    {t(`home_budget_kick_${b}`)}
                  </span>
                  <span
                    className={cn(
                      'serif text-[20px] md:text-[32px] leading-none',
                      premium ? 'text-star' : 'text-ivory',
                    )}
                  >
                    {t(`tier_${b}`)}
                  </span>
                  <span className="text-[14px] leading-snug text-ivory/55 md:max-w-[34ch]">
                    {t(`home_budget_text_${b}`)}
                  </span>
                </span>
                <span
                  className={cn(
                    'shrink-0 flex items-center gap-1.5 md:self-end lbl !text-[11px] md:!text-[10px]',
                    premium ? 'text-star' : 'text-ivory/70',
                  )}
                >
                  <span className="hidden md:inline">{t('home_go')}</span>
                  <ChevronRight
                    size={16}
                    className="transition-transform group-hover:translate-x-0.5"
                  />
                </span>
              </Link>
            );
          })}
        </div>
      </section>
    </>
  );
}
