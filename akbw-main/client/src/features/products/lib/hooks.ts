import {
  getProductsRequest,
  getProductByIdRequest,
  getRecommendedProductsRequest,
  getStylesRequest,
} from '@/shared/config/api/product/product.request';
import { IProduct, IProductFilters } from '@/shared/config/api/product/product.model';
import { useQuery } from '@tanstack/react-query';

export const useProducts = (params: IProductFilters = {}) => {
  return useQuery({
    queryKey: ['products', params],
    queryFn: () => getProductsRequest(params),
  });
};

export const useProduct = (id: string | number, initialData?: IProduct) => {
  return useQuery({
    queryKey: ['product', id],
    queryFn: () => getProductByIdRequest(id),
    enabled: !!id,
    // sahifa serverda olgan ma'lumot — darhol ko'rsatiladi, 1 daqiqa ichida qayta so'ralmaydi
    initialData,
    staleTime: initialData ? 60_000 : undefined,
    // mahsulot topilmasa sahifaning o'zi "Mahsulot topilmadi" deb ko'rsatadi
    meta: { ignore404: true },
  });
};

export const useRecommendedProducts = () => {
  return useQuery({
    queryKey: ['recommended-products'],
    queryFn: () => getRecommendedProductsRequest(),
  });
};

export const useStyles = () => {
  return useQuery({
    queryKey: ['styles'],
    queryFn: () => getStylesRequest(),
  });
};
