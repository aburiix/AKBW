import { cache } from 'react';
import { BASE_URL } from '../URLs';
import type { IProduct } from './product.model';

/**
 * Mahsulotni SERVERDA olish (sahifa HTML'i uchun).
 * - `cache`: generateMetadata va sahifa bitta so'rovda API'ni bir marta chaqiradi
 * - Accept-Language: sahifa tilida (axios klienti serverda tilni bilmaydi va doim uz yuborardi)
 * - revalidate 60: bir daqiqa ichida qayta ochilsa API'ga bormaydi
 *
 * Natija: 'not-found' — mahsulot yo'q (sahifa 404 beradi); null — API javob bermadi (klient o'zi qayta urinadi).
 */
export const getProductForPage = cache(
  async (id: string, locale: string): Promise<IProduct | 'not-found' | null> => {
    if (!/^\d+$/.test(id)) return 'not-found';
    try {
      const res = await fetch(`${BASE_URL}/product/${id}`, {
        headers: { 'Accept-Language': locale },
        next: { revalidate: 60, tags: [`product-${id}`] },
        signal: AbortSignal.timeout(8000),
      });
      if (res.status === 404) return 'not-found';
      if (!res.ok) return null;
      return (await res.json()) as IProduct;
    } catch {
      return null;
    }
  },
);
