import httpClient from '../httpClient';
import type { BrandSort, IBrandDetails, IBrandListItem } from './brand.model';

export const getBrandsRequest = async (params: {
  q?: string;
  sort?: BrandSort;
}): Promise<{ ok: boolean; data: IBrandListItem[] }> =>
  (await httpClient.get('/brands', { params })).data;

export const getBrandRequest = async (
  slug: string,
): Promise<{ ok: boolean; brand: IBrandDetails }> =>
  (await httpClient.get(`/brands/${encodeURIComponent(slug)}`)).data;
