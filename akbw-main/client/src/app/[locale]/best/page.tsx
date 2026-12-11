export const revalidate = 3600;

import type { Metadata } from 'next';
import { pageMetadata } from '@/shared/config/seo';
import BestSellersPageClient from './BestSellersPageClient';

interface BestPageProps {
  params: Promise<{
    locale: string;
  }>;
}

export async function generateMetadata({
  params,
}: BestPageProps): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, 'best', '/best');
}

export default async function BestPage(_props: BestPageProps) {
  return <BestSellersPageClient />;
}
