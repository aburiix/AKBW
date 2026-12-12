'use client';

import { useEffect } from 'react';
import { useRouter } from '@/shared/config/i18n/navigation';

// Eski «Yordam» va «Mahsulot sörovi» sahifasi — endi bitta umumiy chat (AI + operator)
export default function Page() {
  const router = useRouter();
  useEffect(() => {
    const operator =
      new URLSearchParams(window.location.search).get('kind') === 'help';
    router.replace('/profile');
    setTimeout(
      () =>
        window.dispatchEvent(
          new CustomEvent('akbw:assistant', { detail: { operator } }),
        ),
      300,
    );
  }, [router]);
  return null;
}
