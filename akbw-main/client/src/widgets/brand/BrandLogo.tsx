import Image from 'next/image';
import { cn } from '@/shared/lib/utils';

/** Brend logotipi: oltin halqa ichida rasm yoki bosh harf (kabinet profili kabi) */
export default function BrandLogo({
  name,
  logo,
  size = 64,
  className,
}: {
  name: string;
  logo?: string | null;
  size?: number;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'shrink-0 rounded-full p-[2px] bg-[conic-gradient(from_200deg,#c8986a,#efe8db,#6b6e5f,#c8986a)] inline-block',
        className,
      )}
      style={{ width: size, height: size }}
    >
      <span className="relative w-full h-full rounded-full overflow-hidden bg-[#24180f] grid place-items-center">
        {logo ? (
          <Image
            src={logo}
            alt={name}
            fill
            sizes={`${size}px`}
            className="object-cover"
          />
        ) : (
          <span
            className="serif text-[#efe8db] leading-none"
            style={{ fontSize: Math.round(size * 0.38) }}
          >
            {name?.[0]?.toUpperCase() ?? 'A'}
          </span>
        )}
      </span>
    </span>
  );
}
