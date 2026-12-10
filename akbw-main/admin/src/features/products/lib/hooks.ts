import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import {
  getProductsRequest,
  createProductRequest,
  updateProductRequest,
  deleteProductRequest,
  bulkDeleteProductsRequest,
  postProductToChannelRequest,
  getChannelStatusRequest,
  publishProductRequest,
  rejectProductRequest,
  importLinkRequest,
  getImportSettingsRequest,
  updateImportSettingsRequest,
} from '@/shared/config/api/product/product.request';
import type {
  ICreateProduct,
  IImportSettings,
  IProductFilters,
} from '@/shared/config/api/product/product.model';
import { toast } from 'sonner';
import { extractError } from '@/shared/lib/extractError';

export const useProducts = (params: IProductFilters, enabled = true) => {
  return useQuery({
    queryKey: ['products', params],
    queryFn: () => getProductsRequest(params),
    enabled,
    placeholderData: keepPreviousData,
  });
};

export const useCreateProduct = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (product: ICreateProduct) => createProductRequest(product),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success('Mahsulot muvaffaqiyatli yaratildi');
      reportChannel(data?.channel, 'Telegram kanalga yuborildi');
    },
    onError: (error) => {
      toast.error(extractError(error) || 'Mahsulot yaratishda xatolik yuz berdi');
    },
  });
};

export const useUpdateProduct = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (product: { id: number } & Partial<ICreateProduct>) =>
      updateProductRequest(product),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success('Mahsulot muvaffaqiyatli yangilandi');
      reportChannel(data?.channel, 'Telegram kanaldagi post ham yangilandi');
    },
    onError: (error) => {
      toast.error(extractError(error) || 'Mahsulot yangilashda xatolik yuz berdi');
    },
  });
};

export const useDeleteProduct = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deleteProductRequest(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success('Mahsulot muvaffaqiyatli o‘chirildi');
    },
    onError: (error) => {
      toast.error(extractError(error) || 'Mahsulot o‘chirishda xatolik yuz berdi');
    },
  });
};

/** Server kanal natijasini qaytarsa — admin ko'radi (xato jim qolmaydi) */
const reportChannel = (channel: { ok: boolean; error?: string } | undefined, okText: string) => {
  if (!channel) return;
  if (channel.ok) toast.success(okText);
  else toast.error(`Kanalga yuborilmadi: ${channel.error ?? 'nomaʼlum xato'}`);
};

export const useChannelStatus = () =>
  useQuery({
    queryKey: ['channel-status'],
    queryFn: getChannelStatusRequest,
    staleTime: 5 * 60 * 1000,
  });

export const usePostToChannel = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => postProductToChannelRequest(id),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success(data?.message || 'Telegram kanalga yuborildi');
    },
    onError: (error) => {
      toast.error(extractError(error) || 'Kanalga yuborib bo‘lmadi');
    },
  });
};

/** Qoralamani chop etish — yetishmagan maydonlar bo'lsa server sababini aytadi */
export const usePublishProduct = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, postToChannel }: { id: number; postToChannel?: boolean }) =>
      publishProductRequest(id, !!postToChannel),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success(data?.message || 'Mahsulot chop etildi');
      reportChannel(data?.channel, 'Telegram kanalga yuborildi');
    },
    onError: (error) => {
      toast.error(extractError(error) || 'Chop etib bo‘lmadi');
    },
  });
};

export const useRejectProduct = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) => rejectProductRequest(id, reason),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success(data?.message || 'Mahsulot rad etildi');
    },
    onError: (error) => {
      toast.error(extractError(error) || 'Rad etib bo‘lmadi');
    },
  });
};

export const useImportSettings = (enabled = true) =>
  useQuery({ queryKey: ['import-settings'], queryFn: getImportSettingsRequest, enabled });

export const useUpdateImportSettings = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<IImportSettings>) => updateImportSettingsRequest(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['import-settings'] });
      toast.success('Import sozlamalari saqlandi');
    },
    onError: (error) => {
      toast.error(extractError(error) || 'Saqlab bo‘lmadi');
    },
  });
};

export const useImportLink = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: importLinkRequest,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success(
        `«${data.name}» — ${data.price.toLocaleString('ru-RU')} so‘m. Kutishda: tekshirib tasdiqlang.`,
        { duration: 7000 },
      );
      if (data.warnings?.length) {
        toast.warning(`Tekshiring: ${data.warnings.join('; ')}`, { duration: 12000 });
      }
    },
    onError: (error) => {
      toast.error(extractError(error) || 'Havoladan mahsulot olinmadi', { duration: 10000 });
    },
  });
};

export const useBulkDeleteProducts = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ids: number[]) => bulkDeleteProductsRequest(ids),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      if (data.skipped?.length) {
        toast.warning(
          `${data.message}. Qoldirilganlar: ${data.skipped.map((s) => `#${s.id}`).join(', ')} — mijoz buyurtmalari buzilmasligi uchun.`,
          { duration: 10000 },
        );
      } else {
        toast.success(data.message);
      }
    },
    onError: (error) => {
      toast.error(extractError(error) || 'O‘chirib bo‘lmadi');
    },
  });
};
