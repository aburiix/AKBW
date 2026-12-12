import React from 'react';
import { setRequestLocale } from 'next-intl/server';
import ImportSettingsPage from '@/features/products/ui/import-settings-page';

type Props = {
  params: Promise<{ locale: string }>;
};

export default async function Page({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  return <ImportSettingsPage />;
}
