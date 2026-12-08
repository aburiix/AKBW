import httpClient from '../httpClient';
import {
  ENDP_PRODUCT_CATEGORIES_CREATE,
  ENDP_PRODUCT_CREATE,
  ENDP_PRODUCT,
  ENDP_PRODUCT_SIZES,
  ENDP_PRODUCT_COLORS,
  ENDP_UPLOAD,
} from '../URLs';

import {
  ICreateCategory,
  ICreateProduct,
  IUpdateProduct,
  ICategory,
  IProductListResponse,
  IProductFilters,
  IImportSettings,
} from './product.model';

export const createProductRequest = async (product: ICreateProduct) => {
  return (await httpClient.post(ENDP_PRODUCT_CREATE, product)).data;
};

export const getProductsRequest = async (
  params: IProductFilters,
): Promise<IProductListResponse> => {
  return (await httpClient.get(ENDP_PRODUCT, { params })).data;
};

/** Belgilanganlarni bittada o'chirish (buyurtmasi borlari qoldiriladi) */
export const bulkDeleteProductsRequest = async (
  ids: number[],
): Promise<{
  ok: boolean;
  deleted: number[];
  skipped: { id: number; reason: string }[];
  message: string;
}> => {
  return (await httpClient.post(`${ENDP_PRODUCT}/bulk-delete`, { ids }, { timeout: 60_000 })).data;
};

export const deleteProductRequest = async (id: number) => {
  return await httpClient.delete(`${ENDP_PRODUCT}/${id}`);
};

/** Mahsulotni Telegram kanalga yuborish (posti bor bo'lsa — yangilash) */
export const postProductToChannelRequest = async (
  id: number,
): Promise<{ ok: boolean; message: string; updated: boolean }> => {
  return (await httpClient.post(`${ENDP_PRODUCT}/${id}/channel`)).data;
};

/** Qoralamani chop etish (+ ixtiyoriy Telegram kanalga yuborish) */
export const publishProductRequest = async (
  id: number,
  post_to_channel = false,
): Promise<{ ok: boolean; message: string; channel?: { ok: boolean; error?: string } }> => {
  return (await httpClient.post(`/import/publish/${id}`, { post_to_channel }, { timeout: 60_000 })).data;
};

/** Brend mahsulotini sabab bilan rad etish (brend kabinetida ko'rinadi) */
export const rejectProductRequest = async (id: number, reason: string): Promise<{ ok: boolean; message: string }> => {
  return (await httpClient.post(`${ENDP_PRODUCT}/${id}/reject`, { reason })).data;
};

export interface ILinkImportResult {
  ok: boolean;
  id: number;
  name: string;
  price: number;
  images: number;
  warnings: string[];
  message: string;
  source?: string;
}

/** Havola orqali qo'shish: server sahifani ochadi, AI moslaydi → "Kutishda" (1 daqiqagacha) */
export const importLinkRequest = async (data: {
  url: string;
  categories?: number[];
}): Promise<ILinkImportResult> => {
  return (await httpClient.post('/import/link', data, { timeout: 180_000 })).data;
};

export const getImportSettingsRequest = async (): Promise<{
  settings: IImportSettings;
  ai_available: boolean;
}> => {
  return (await httpClient.get('/import/settings')).data;
};

export const updateImportSettingsRequest = async (
  data: Partial<IImportSettings>,
): Promise<{ settings: IImportSettings; ai_available: boolean }> => {
  return (await httpClient.put('/import/settings', data)).data;
};

export const getChannelStatusRequest = async (): Promise<{ enabled: boolean }> => {
  return (await httpClient.get(`${ENDP_PRODUCT}/channel/status`)).data;
};

export const updateProductRequest = async (product: IUpdateProduct) => {
  const { id, ...data } = product;
  return (await httpClient.put(`${ENDP_PRODUCT_CREATE}/${id}`, data)).data;
};

export const createCategoriesRequest = async (category: ICreateCategory) => {
  return await httpClient.post(ENDP_PRODUCT_CATEGORIES_CREATE, category);
};

export const updateCategoriesRequest = async (
  category: Partial<ICreateCategory> & { id: number },
) => {
  const { id, ...data } = category;
  return await httpClient.put(`${ENDP_PRODUCT_CATEGORIES_CREATE}/${id}`, data);
};

export const getCategoriesRequest = async (
  q?: string,
): Promise<ICategory[]> => {
  return (
    await httpClient.get(ENDP_PRODUCT_CATEGORIES_CREATE, { params: { q } })
  ).data;
};

export const getCategoryByIdRequest = async (id: number): Promise<any> => {
  return (await httpClient.get(`${ENDP_PRODUCT_CATEGORIES_CREATE}/${id}`)).data;
};

export const deleteCategoriesRequest = async (id: number) => {
  return await httpClient.delete(`${ENDP_PRODUCT_CATEGORIES_CREATE}/${id}`);
};

export const getSizesRequest = async (): Promise<any[]> => {
  return (await httpClient.get(ENDP_PRODUCT_SIZES)).data;
};

export const createSizeRequest = async (data: any) => {
  return (await httpClient.post(ENDP_PRODUCT_SIZES, data)).data;
};

export const getColorsRequest = async (): Promise<any[]> => {
  return (await httpClient.get(ENDP_PRODUCT_COLORS)).data;
};

export const createColorRequest = async (data: any) => {
  return (await httpClient.post(ENDP_PRODUCT_COLORS, data)).data;
};

export const uploadImageRequest = async (file: File) => {
  const formData = new FormData();
  formData.append('image', file);
  return (
    await httpClient.post(ENDP_UPLOAD, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
  ).data;
};

export const deleteSizeRequest = async (id: number) => {
  return (await httpClient.delete(`${ENDP_PRODUCT_SIZES}/${id}`)).data;
};

export const deleteColorRequest = async (id: number) => {
  return (await httpClient.delete(`${ENDP_PRODUCT_COLORS}/${id}`)).data;
};
