import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  createFactoryProductRequest,
  deleteFactoryProductRequest,
  getCategoriesRequest,
  getColorsRequest,
  getPriceTiersRequest,
  getFactoryProductRequest,
  getFactoryProductsRequest,
  getSizesRequest,
  updateFactoryProductRequest,
  updateStockRequest,
} from '@/shared/config/api/factory/product.requests';

const errText = (e: any) => e?.response?.data?.message || 'Xatolik yuz berdi';

export const useFactoryProducts = () =>
  useQuery({
    queryKey: ['factory-products'],
    queryFn: getFactoryProductsRequest,
  });

export const useFactoryProduct = (id: number | null) =>
  useQuery({
    queryKey: ['factory-product', id],
    queryFn: () => getFactoryProductRequest(id as number),
    enabled: !!id,
  });

export const useCatalog = () => {
  const categories = useQuery({
    queryKey: ['catalog-categories'],
    queryFn: getCategoriesRequest,
    staleTime: 10 * 60_000,
  });
  const sizes = useQuery({
    queryKey: ['catalog-sizes'],
    queryFn: getSizesRequest,
    staleTime: 10 * 60_000,
  });
  const colors = useQuery({
    queryKey: ['catalog-colors'],
    queryFn: getColorsRequest,
    staleTime: 10 * 60_000,
  });
  const tiers = useQuery({
    queryKey: ['catalog-price-tiers'],
    queryFn: getPriceTiersRequest,
    staleTime: 10 * 60_000,
  });
  return {
    categories: categories.data ?? [],
    sizes: sizes.data ?? [],
    colors: colors.data ?? [],
    priceTiers: tiers.data ?? null,
    isLoading: categories.isLoading || sizes.isLoading || colors.isLoading,
  };
};

export const useCreateFactoryProduct = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createFactoryProductRequest,
    onSuccess: (d) => {
      toast.success(d.message);
      qc.invalidateQueries({ queryKey: ['factory-products'] });
    },
    onError: (e) => toast.error(errText(e)),
  });
};

export const useUpdateFactoryProduct = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updateFactoryProductRequest,
    onSuccess: (d) => {
      toast.success(d.message);
      qc.invalidateQueries({ queryKey: ['factory-products'] });
      qc.invalidateQueries({ queryKey: ['factory-product', d.data?.id] });
    },
    onError: (e) => toast.error(errText(e)),
  });
};

export const useDeleteFactoryProduct = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteFactoryProductRequest,
    onSuccess: (d) => {
      toast.success(d.message);
      qc.invalidateQueries({ queryKey: ['factory-products'] });
    },
    onError: (e) => toast.error(errText(e)),
  });
};

/** Qoldiqni saqlaş (tekşiruvga ketmaydi) */
export const useUpdateStock = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updateStockRequest,
    onSuccess: (d) => {
      toast.success(d.message);
      qc.invalidateQueries({ queryKey: ['factory-products'] });
      qc.invalidateQueries({ queryKey: ['factory-product', d.data?.id] });
    },
    onError: (e) => toast.error(errText(e)),
  });
};
