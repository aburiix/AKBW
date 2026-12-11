import React from 'react';
import PriceTiers from '@/features/price-tiers/ui';
import { setRequestLocale } from 'next-intl/server';

type Props = {
  params: Promise<{ locale: string }>;
};

export default async function PriceTiersPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  return <PriceTiers />;
}
