import { Suspense } from 'react';
import FinanceTabs from '@/features/payments/ui/finance-tabs';

// Moliya → To'lovlar: mijozlardan tuşum + sotuvçilarga tölov (bitta sahifa, 2 ta bölim)
export default function page() {
  return (
    <Suspense>
      <FinanceTabs />
    </Suspense>
  );
}
