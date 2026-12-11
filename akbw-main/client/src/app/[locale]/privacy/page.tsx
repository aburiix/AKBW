import Privacy from '@/features/privacy/ui';
import React from 'react';
import type { Metadata } from 'next';
import { pageMetadata } from '@/shared/config/seo';

export const revalidate = 86400;

interface PrivacyPageProps {
  params: Promise<{
    locale: string;
  }>;
}

export async function generateMetadata({
  params,
}: PrivacyPageProps): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, 'privacy', '/privacy');
}

export default async function page(_params: PrivacyPageProps) {
  return (
    <>
      <Privacy />
    </>
  );
}
