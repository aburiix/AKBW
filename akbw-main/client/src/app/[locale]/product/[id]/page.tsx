import Product from '@/features/product/ui';
import React from 'react';
import type { Metadata } from 'next';
import { buildMetadata } from '@/shared/config/seo';
import { PRODUCT_INFO } from '@/shared/constants/data';
import { getProductForPage } from '@/shared/config/api/product/product.server';
import { notFound } from 'next/navigation';

interface ProductPageProps {
  params: Promise<{
    id: string;
    locale: string;
  }>;
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { id, locale } = await params;
  // Mahsulot yöq — haqiqiy 404
  const product = await getProductForPage(id, locale);
  if (product === 'not-found') notFound();

  if (!product) {
    return { title: { absolute: PRODUCT_INFO.name } };
  }

  const brandName: string | undefined = product.brand?.name;
  const title = brandName
    ? `${product.name} — ${brandName} | ${PRODUCT_INFO.name}`
    : `${product.name} | ${PRODUCT_INFO.name}`;
  const description = (
    product.description ||
    `${product.name}${brandName ? ` — ${brandName}` : ''}. AKBW`
  )
    .replace(/\s+/g, ' ')
    .slice(0, 300);
  return buildMetadata({
    locale,
    path: `/product/${id}`,
    title,
    description,
    images: product.product_images?.length
      ? product.product_images.slice(0, 4)
      : undefined,
  });
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { id, locale } = await params;
  const baseUrl = 'https://akbw.uz';
  // Mahsulot yo'q — haqiqiy 404 (Google uni oddiy sahifa deb indekslamaydi).
  // API javob bermasa (null) sahifa yiqilmaydi — klient o'zi qayta yuklaydi.
  const result = await getProductForPage(id, locale);
  if (result === 'not-found') notFound();
  const product = result;

  const jsonLd = product
    ? {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: product.name,
        description: product.description,
        image:
          product.product_images?.length > 0
            ? product.product_images
            : [`${baseUrl}${PRODUCT_INFO.logo}`],
        url: `${baseUrl}/${locale}/product/${id}`,
        offers: {
          '@type': 'Offer',
          price: product.price,
          priceCurrency: 'UZS',
          availability: 'https://schema.org/InStock',
          seller: {
            '@type': 'Organization',
            name: PRODUCT_INFO.name,
            url: baseUrl,
          },
        },
        brand: {
          '@type': 'Brand',
          name: product.brand?.name || PRODUCT_INFO.name,
        },
        category: product.categories?.[0]?.name || 'Fashion',
        aggregateRating: product.rating
          ? {
              '@type': 'AggregateRating',
              ratingValue: product.rating,
              bestRating: '5',
              worstRating: '1',
            }
          : undefined,
      }
    : null;

  const breadcrumbJsonLd = product
    ? {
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
            name: product.categories?.[0]?.name || 'Products',
            item: `${baseUrl}/${locale}/search`,
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: product.name,
            item: `${baseUrl}/${locale}/product/${id}`,
          },
        ],
      }
    : null;

  return (
    <>
      {jsonLd && (
        <script
          id="product-jsonld"
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
          }}
        />
      )}
      {breadcrumbJsonLd && (
        <script
          id="breadcrumb-jsonld"
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(breadcrumbJsonLd).replace(/</g, '\\u003c'),
          }}
        />
      )}
      {/* serverda olingan ma'lumot klientga beriladi: ikkinchi so'rov va skelet yo'q, HTML'da mahsulot matni bor */}
      <Product id={id} initialProduct={product ?? undefined} />
    </>
  );
}
