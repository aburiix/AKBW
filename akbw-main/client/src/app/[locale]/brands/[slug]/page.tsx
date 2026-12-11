import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { buildMetadata } from '@/shared/config/seo';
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

  const title = `${brand.name} — ${PRODUCT_INFO.name}`;
  const fallback = {
    uz: `${brand.name} brendi kiyimlari AKBW marketpleysida.`,
    ru: `Одежда бренда ${brand.name} на маркетплейсе AKBW.`,
    en: `${brand.name} clothing on the AKBW marketplace.`,
  } as Record<string, string>;
  const description = (brand.description || fallback[locale] || fallback.uz)
    .replace(/\s+/g, ' ')
    .slice(0, 300);
  return buildMetadata({
    locale,
    path: `/brands/${brand.slug}`,
    title,
    description,
    images: brand.logo ? [brand.logo] : undefined,
  });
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
