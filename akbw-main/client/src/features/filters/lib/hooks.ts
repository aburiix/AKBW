import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { getColors, getSizes } from '@/features/product/lib/api';
import { IProductFilters } from '@/shared/config/api/product/product.model';
import { getProductsRequest } from '@/shared/config/api/product/product.request';

export const useColors = () => {
  return useQuery({
    queryKey: ['colors'],
    queryFn: getColors,
  });
};

export const useSizes = () => {
  return useQuery({
    queryKey: ['sizes'],
    queryFn: getSizes,
  });
};

export const useProducts = (filters: IProductFilters) => {
  return useQuery({
    queryKey: ['products', filters],
    queryFn: () => getProductsRequest(filters),
  });
};

/** Katalog: sahifalab yuklash («Yana ko'rsatish») */
export const useProductPages = (filters: Omit<IProductFilters, 'page'>) => {
  return useInfiniteQuery({
    queryKey: ['products-pages', filters],
    queryFn: ({ pageParam }) =>
      getProductsRequest({ ...filters, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.meta && last.meta.page < last.meta.totalPages
        ? last.meta.page + 1
        : undefined,
  });
};
