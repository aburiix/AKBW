import { cn } from '@/shared/lib/utils';

/**
 * Yagona nom shakli: «AKBW | ADMIN», «AKBW | HAMKOR».
 * AKBW — logo şrifti (Kenao), çiziq, keyin qism nomi (Futura, katta harf).
 */
const SIZES = {
  sm: { logo: 'text-[22px]', bar: 'h-[18px]', part: 'text-[11px]', gap: 'gap-2' },
  md: { logo: 'text-[26px]', bar: 'h-[20px]', part: 'text-[12px]', gap: 'gap-2.5' },
  lg: { logo: 'text-[44px] sm:text-[56px]', bar: 'h-[34px] sm:h-[42px]', part: 'text-[15px] sm:text-[18px]', gap: 'gap-3.5' },
} as const;

export default function BrandMark({
  part,
  size = 'md',
  className,
  partClassName,
}: {
  part: string;
  size?: keyof typeof SIZES;
  className?: string;
  /** masalan, yiğilgan menyuda qism nomini yaşiriş uçun */
  partClassName?: string;
}) {
  const s = SIZES[size];
  return (
    <span className={cn('inline-flex items-center whitespace-nowrap', s.gap, className)} aria-label={`AKBW | ${part}`}>
      <span className={cn('font-logo leading-none tracking-wide', s.logo)}>AKBW</span>
      <span aria-hidden className={cn('w-px bg-line2', s.bar, partClassName)} />
      <span
        aria-hidden
        className={cn('font-label font-medium uppercase leading-none tracking-[0.2em] text-ink', s.part, partClassName)}
      >
        {part}
      </span>
    </span>
  );
}
