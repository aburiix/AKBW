import SearchPage from '@/features/search/ui';
import React from 'react';
import type { Metadata } from 'next';
import { pageMetadata } from '@/shared/config/seo';

interface SearchPageProps {
  params: Promise<{
    locale: string;
  }>;
}

export async function generateMetadata({
  params,
}: SearchPageProps): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, 'search', '/search', { noindex: true });
}

export default async function page(_params: SearchPageProps) {
  return <SearchPage />;
}
