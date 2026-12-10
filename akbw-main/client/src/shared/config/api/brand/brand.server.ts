import { cache } from 'react';
import { BASE_URL } from '../URLs';
import type { IBrandDetails } from './brand.model';

/** Brendni SERVERDA olish (sahifa sarlavhasi/SEO uchun). 'not-found' — 404 */
export const getBrandForPage = cache(
  async (
    slug: string,
    locale: string,
  ): Promise<IBrandDetails | 'not-found' | null> => {
    if (!/^\d+/.test(slug)) return 'not-found';
    try {
      const res = await fetch(
        `${BASE_URL}/brands/${encodeURIComponent(slug)}`,
        {
          headers: { 'Accept-Language': locale },
          next: { revalidate: 60 },
          signal: AbortSignal.timeout(8000),
        },
      );
      if (res.status === 404) return 'not-found';
      if (!res.ok) return null;
      return ((await res.json()) as { brand: IBrandDetails }).brand;
    } catch {
      return null;
    }
  },
);
