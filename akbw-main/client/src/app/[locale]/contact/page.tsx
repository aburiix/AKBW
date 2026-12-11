import ContactPage from '@/features/contact/ui';
import React from 'react';
import type { Metadata } from 'next';
import { pageMetadata, seoText } from '@/shared/config/seo';
import { PRODUCT_INFO } from '@/shared/constants/data';

export const revalidate = 86400;

interface ContactPageProps {
  params: Promise<{
    locale: string;
  }>;
}

export async function generateMetadata({
  params,
}: ContactPageProps): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, 'contact', '/contact');
}

export default async function page({ params }: ContactPageProps) {
  const { locale } = await params;
  const baseUrl = 'https://akbw.uz';
  const seo = seoText(locale, 'contact');

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ContactPage',
    name: seo.title,
    description: seo.description,
    url: `${baseUrl}/${locale}/contact`,
    mainEntity: {
      '@type': 'Organization',
      name: PRODUCT_INFO.name,
      url: baseUrl,
      contactPoint: {
        '@type': 'ContactPoint',
        telephone: PRODUCT_INFO.contact.phone,
        contactType: 'customer service',
        areaServed: 'UZ',
        availableLanguage: ['en', 'ru', 'uz'],
      },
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
        item: `${baseUrl}/${locale}/contact`,
      },
    ],
  };

  return (
    <>
      <script
        id="contact-jsonld"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <script
        id="contact-breadcrumb-jsonld"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbJsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <ContactPage />
    </>
  );
}
