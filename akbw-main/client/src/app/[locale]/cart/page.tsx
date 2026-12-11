import Cart from '@/features/cart/ui';
import React from 'react';
import type { Metadata } from 'next';
import { pageMetadata } from '@/shared/config/seo';

interface CartPageProps {
  params: Promise<{
    locale: string;
  }>;
}

export async function generateMetadata({
  params,
}: CartPageProps): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, 'cart', '/cart', { noindex: true });
}

export default async function page(_params: CartPageProps) {
  return (
    <>
      <Cart />
    </>
  );
}
