import { MetadataRoute } from 'next';
import { routing } from '@/shared/config/i18n/routing';
import { BASE_URL } from '@/shared/config/api/URLs';

// Sitemap soatiga bir marta yangilanadi (har so'rovda API'ga bormaydi)
export const revalidate = 3600;

const SITE = 'https://akbw.uz';

// Faqat qidiruvda chiqishi kerak bo'lgan ochiq sahifalar.
// Savat, sevimlilar, filtr, qidiruv — shaxsiy/takroriy sahifalar, sitemap'ga kirmaydi.
const STATIC_PAGES: { path: string; priority: number; freq: 'daily' | 'weekly' | 'monthly' }[] = [
  { path: '', priority: 1, freq: 'daily' },
  { path: '/new', priority: 0.9, freq: 'daily' },
  { path: '/best', priority: 0.9, freq: 'daily' },
  { path: '/about', priority: 0.6, freq: 'monthly' },
  { path: '/contact', priority: 0.6, freq: 'monthly' },
  { path: '/privacy', priority: 0.3, freq: 'monthly' },
  { path: '/terms', priority: 0.3, freq: 'monthly' },
];

type SitemapProduct = { id: number; updatedAt?: string };

/** Chop etilgan barcha mahsulotlar (API sahifalab beradi, sahifada ko'pi bilan 100 ta) */
async function fetchProducts(): Promise<SitemapProduct[]> {
  const out: SitemapProduct[] = [];
  try {
    for (let page = 1; page <= 50; page++) {
      const res = await fetch(`${BASE_URL}/product?limit=100&page=${page}`, {
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) break;
      const json = (await res.json()) as { data?: SitemapProduct[]; meta?: { totalPages?: number } };
      out.push(...(json.data ?? []));
      if (page >= (json.meta?.totalPages ?? 1)) break;
    }
  } catch {
    // API javob bermasa sitemap faqat statik sahifalar bilan chiqadi
  }
  return out;
}

const alternates = (path: string) => ({
  languages: Object.fromEntries(routing.locales.map((l) => [l, `${SITE}/${l}${path}`])),
});

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [];

  for (const page of STATIC_PAGES) {
    for (const locale of routing.locales) {
      entries.push({
        url: `${SITE}/${locale}${page.path}`,
        changeFrequency: page.freq,
        priority: page.priority,
        alternates: alternates(page.path),
      });
    }
  }

  for (const p of await fetchProducts()) {
    const path = `/product/${p.id}`;
    for (const locale of routing.locales) {
      entries.push({
        url: `${SITE}/${locale}${path}`,
        lastModified: p.updatedAt ? new Date(p.updatedAt) : undefined,
        changeFrequency: 'weekly',
        priority: 0.8,
        alternates: alternates(path),
      });
    }
  }

  return entries;
}
