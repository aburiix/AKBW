'use client';

import React from 'react';
import { useSearchParams } from 'next/navigation';
import { usePathname, useRouter } from '@/shared/config/i18n/navigation';
import { useAdminMe } from '@/widgets/header/lib/hooks';
import { can } from '@/shared/lib/access';
import { cn } from '@/shared/lib/utils';
import Payments from './index';
import Payouts from '@/features/payouts/ui';

type Tab = 'in' | 'payouts';

/**
 * Moliya → To'lovlar: bitta sahifada ikki yönalişh
 *  - «Mijozlardan tuşum» — Payme/Click/Paynet tranzaksiyalari
 *  - «Sotuvçilarga tölov» — AKBW sotuvçilarga qancha qarz va tölovlar
 * ?tab=payouts — ikkinçisi oçiladi (eski /payouts ham şu yerga keladi)
 */
export default function FinanceTabs() {
  const { data: me } = useAdminMe();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  // admin hali yuklanmagan bölsa — ikkala bölim ham körinadi (haqiqiy tekşiruv serverda)
  const admin = me?.admin;
  const canIn = !admin || can(admin, 'payments');
  const canOut = !admin || can(admin, 'payouts');
  const want: Tab = params.get('tab') === 'payouts' ? 'payouts' : 'in';
  const tab: Tab =
    want === 'payouts' ? (canOut ? 'payouts' : 'in') : canIn ? 'in' : 'payouts';

  const tabs: [Tab, string, boolean][] = [
    ['in', 'Mijozlardan tuşum', canIn],
    ['payouts', 'Sotuvçilarga tölov', canOut],
  ];
  const visible = tabs.filter(([, , ok]) => ok);

  return (
    <div className="space-y-6">
      {visible.length > 1 && (
        <div className="inline-flex p-1 rounded-2xl bg-gray-100 gap-1">
          {visible.map(([key, label]) => (
            <button
              key={key}
              onClick={() =>
                router.replace(
                  key === 'payouts' ? `${pathname}?tab=payouts` : pathname,
                )
              }
              className={cn(
                'px-5 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-widest transition',
                tab === key
                  ? 'bg-white text-black shadow-sm'
                  : 'text-gray-500 hover:text-black',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {tab === 'payouts' ? <Payouts /> : <Payments />}
    </div>
  );
}
