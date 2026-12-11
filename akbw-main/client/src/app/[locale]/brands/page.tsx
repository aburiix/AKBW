import type { Metadata } from 'next';
import { pageMetadata } from '@/shared/config/seo';
import BrandsPageClient from './BrandsPageClient';

export const revalidate = 300;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, 'brands', '/brands');
}

export default function Page() {
  return <BrandsPageClient />;
}
