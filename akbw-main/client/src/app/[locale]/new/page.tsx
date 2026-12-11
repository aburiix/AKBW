export const revalidate = 3600;

import type { Metadata } from 'next';
import { pageMetadata } from '@/shared/config/seo';
import NewArrivalsPageClient from './NewArrivalsPageClient';

interface NewPageProps {
  params: Promise<{
    locale: string;
  }>;
}

export async function generateMetadata({
  params,
}: NewPageProps): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, 'new', '/new');
}

export default async function NewPage(_params: NewPageProps) {
  return <NewArrivalsPageClient />;
}
