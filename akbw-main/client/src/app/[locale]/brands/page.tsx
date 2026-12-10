import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { routing } from '@/shared/config/i18n/routing';
import { PRODUCT_INFO } from '@/shared/constants/data';
import BrandsPageClient from './BrandsPageClient';

export const revalidate = 300;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'Brands' });
  const baseUrl = 'https://akbw.uz';
  const url = `${baseUrl}/${locale}/brands`;
  return {
    title: `${t('title')} - ${PRODUCT_INFO.name}`,
    description: t('subtitle'),
    metadataBase: new URL(baseUrl),
    alternates: {
      canonical: url,
      languages: Object.fromEntries(
        routing.locales.map((l) => [l, `${baseUrl}/${l}/brands`]),
      ),
    },
    openGraph: {
      type: 'website',
      locale,
      url,
      title: `${t('title')} - ${PRODUCT_INFO.name}`,
      description: t('subtitle'),
      siteName: PRODUCT_INFO.name,
    },
  };
}

export default function Page() {
  return <BrandsPageClient />;
}
