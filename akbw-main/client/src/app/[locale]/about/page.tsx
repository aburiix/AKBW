import AboutPage from '@/features/about/ui';
import React from 'react';
import type { Metadata } from 'next';
import { pageMetadata, seoText } from '@/shared/config/seo';
import { PRODUCT_INFO } from '@/shared/constants/data';

export const revalidate = 86400;

interface AboutPageProps {
  params: Promise<{
    locale: string;
  }>;
}

export async function generateMetadata({
  params,
}: AboutPageProps): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, 'about', '/about');
}

export default async function page({ params }: AboutPageProps) {
  const { locale } = await params;
  const baseUrl = 'https://akbw.uz';
  const seo = seoText(locale, 'about');

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'AboutPage',
    name: seo.title,
    description: seo.description,
    url: `${baseUrl}/${locale}/about`,
    mainEntity: {
      '@type': 'Organization',
      name: PRODUCT_INFO.name,
      url: baseUrl,
    },
  };

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: PRODUCT_INFO.name,
        item: `${baseUrl}/${locale}`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: seo.title,
        item: `${baseUrl}/${locale}/about`,
      },
    ],
  };

  return (
    <>
      <script
        id="about-jsonld"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <script
        id="about-breadcrumb-jsonld"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbJsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <AboutPage />
    </>
  );
}
