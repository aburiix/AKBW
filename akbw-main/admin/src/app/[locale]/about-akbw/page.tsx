import React from 'react';
import HomeIntroEditor from '@/features/home-intro/ui';
import { setRequestLocale } from 'next-intl/server';

type Props = {
  params: Promise<{ locale: string }>;
};

export default async function AboutAkbwPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  return <HomeIntroEditor />;
}
