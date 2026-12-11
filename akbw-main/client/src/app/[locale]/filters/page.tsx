import FilterPage from '@/features/filters/ui';
import React, { Suspense } from 'react';
import { LoaderCircle } from 'lucide-react';
import type { Metadata } from 'next';
import { pageMetadata } from '@/shared/config/seo';

interface FiltersPageProps {
  params: Promise<{
    locale: string;
  }>;
}

export async function generateMetadata({
  params,
}: FiltersPageProps): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, 'filters', '/filters');
}

export default async function page(_params: FiltersPageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center items-center w-full h-full">
          <LoaderCircle className="w-8 h-8 text-gray-400 animate-spin" />
        </div>
      }
    >
      <FilterPage />
    </Suspense>
  );
}
