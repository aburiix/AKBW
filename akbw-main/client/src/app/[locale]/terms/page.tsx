import TermsAndConditions from '@/features/terms/ui';
import React from 'react';
import type { Metadata } from 'next';
import { pageMetadata } from '@/shared/config/seo';

export const revalidate = 86400;

interface TermsPageProps {
  params: Promise<{
    locale: string;
  }>;
}

export async function generateMetadata({
  params,
}: TermsPageProps): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, 'terms', '/terms');
}

export default async function page(_params: TermsPageProps) {
  return (
    <>
      <TermsAndConditions />
    </>
  );
}
