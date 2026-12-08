import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { routing } from '@/shared/config/i18n/routing';
import { PRODUCT_INFO } from '@/shared/constants/data';
import { getBrandForPage } from '@/shared/config/api/brand/brand.server';
import BrandPageClient from './BrandPageClient';

interface BrandPageProps {
  params: Promise<{ slug: string; locale: string }>;
}

export async function generateMetadata({
  params,
}: BrandPageProps): Promise<Metadata> {
  const { slug, locale } = await params;
  const brand = await getBrandForPage(slug, locale);
  if (brand === 'not-found') notFound();
  if (!brand) return { title: PRODUCT_INFO.name };

  const baseUrl = 'https://akbw.uz';
  const url = `${baseUrl}/${locale}/brands/${brand.slug}`;
  const title = `${brand.name} - ${PRODUCT_INFO.name}`;
  const description =
    brand.description || `${brand.name} — ${PRODUCT_INFO.fullName}`;
  return {
    title,
    description,
    metadataBase: new URL(baseUrl),
    alternates: {
      canonical: url,
      languages: Object.fromEntries(
        routing.locales.map((l) => [l, `${baseUrl}/${l}/brands/${brand.slug}`]),
      ),
    },
    openGraph: {
      type: 'website',
      locale,
      url,
      title,
      description,
      siteName: PRODUCT_INFO.name,
      ...(brand.logo ? { images: [{ url: brand.logo }] } : {}),
    },
  };
}

export default async function Page({ params }: BrandPageProps) {
  const { slug, locale } = await params;
  const brand = await getBrandForPage(slug, locale);
  if (brand === 'not-found') notFound();
  // /brands/11-boshqa-nom → brendning haqiqiy manzili (id bo'yicha topiladi)
  if (brand && brand.slug !== decodeURIComponent(slug)) {
    permanentRedirect(`/${locale}/brands/${brand.slug}`);
  }
  return <BrandPageClient slug={slug} initialBrand={brand ?? undefined} />;
}
