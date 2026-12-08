import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  getBrandRequest,
  getBrandsRequest,
} from '@/shared/config/api/brand/brand.request';
import type {
  BrandSort,
  IBrandDetails,
} from '@/shared/config/api/brand/brand.model';

export const useBrands = (params: { q?: string; sort?: BrandSort } = {}) =>
  useQuery({
    queryKey: ['brands', params],
    queryFn: () => getBrandsRequest(params),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });

export const useBrand = (slug: string, initialData?: IBrandDetails) =>
  useQuery({
    queryKey: ['brand', slug],
    queryFn: async () => (await getBrandRequest(slug)).brand,
    enabled: !!slug,
    initialData,
    staleTime: 60_000,
    meta: { ignore404: true },
  });
