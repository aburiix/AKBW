import type { AgeGroup, Gender } from '@/shared/lib/audience';
import type { PriceTier, PriceTiersInfo } from '@/shared/lib/priceTier';
import httpClient from '../httpClient';
import {
  ENDP_CATALOG_CATEGORIES,
  ENDP_CATALOG_COLORS,
  ENDP_CATALOG_SIZES,
  ENDP_FACTORY_PRODUCTS,
  ENDP_UPLOAD,
} from '../URLs';

export type ProductStatus = 'PUBLISHED' | 'PENDING' | 'REJECTED';

export interface ProductTranslation {
  lang: 'uz' | 'ru' | 'en';
  name: string;
  description: string;
}

export interface FactoryProduct {
  id: number;
  name: string;
  price: number;
  discount: number;
  product_images: string[];
  weight: number;
  volume_x: number;
  volume_y: number;
  volume_z: number;
  status: ProductStatus;
  reject_reason: string | null;
  translations: ProductTranslation[];
  categories: { id: number; name: string }[];
  sizes: { id: number; name: string }[];
  colors: { id: number; name: string }[];
  /** kim uçun (null / [] — belgilanmagan, eski mahsulot) */
  gender: Gender | null;
  age_groups: AgeGroup[];
  /** narx toifasi (server hisoblaydi) */
  price_tier: PriceTier | null;
  orders_count: number;
  /** Qoldiq: har bir ölçam × rang — kiritilgan, sotilgan, hozir bor */
  stock: StockItem[];
  /** jami bor (null — qoldiq kiritilmagan) */
  stock_total: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface StockItem {
  sizeId: number | null;
  colorId: number | null;
  quantity: number;
  sold: number;
  available: number;
}

/** Sotuvçi yuboradigan qoldiq: hozir neçta bor */
export interface StockInput {
  sizeId: number | null;
  colorId: number | null;
  quantity: number;
}

export interface FactoryProductInput {
  /** faqat yangi mahsulotda; keyin — updateStockRequest */
  stock?: StockInput[];
  price?: number;
  discount?: number;
  product_images?: string[];
  categories?: number[];
  sizes?: number[];
  colors?: number[];
  translations?: ProductTranslation[];
  weight?: number;
  volume_x?: number;
  volume_y?: number;
  volume_z?: number;
  gender?: Gender;
  age_groups?: AgeGroup[];
}

export interface CatalogItem {
  id: number;
  name: string;
  parentId?: number | null;
  children?: CatalogItem[];
}

export const getFactoryProductsRequest = async (): Promise<{
  ok: boolean;
  data: FactoryProduct[];
  counts: { all: number; published: number; pending: number; rejected: number };
}> => (await httpClient.get(ENDP_FACTORY_PRODUCTS)).data;

export const getFactoryProductRequest = async (
  id: number,
): Promise<{ ok: boolean; data: FactoryProduct }> =>
  (await httpClient.get(`${ENDP_FACTORY_PRODUCTS}/${id}`)).data;

export const createFactoryProductRequest = async (
  data: FactoryProductInput,
): Promise<{ ok: boolean; message: string; data: FactoryProduct }> =>
  (await httpClient.post(ENDP_FACTORY_PRODUCTS, data)).data;

export const updateFactoryProductRequest = async ({
  id,
  ...data
}: FactoryProductInput & { id: number }): Promise<{
  ok: boolean;
  message: string;
  data: FactoryProduct;
}> => (await httpClient.patch(`${ENDP_FACTORY_PRODUCTS}/${id}`, data)).data;

export const deleteFactoryProductRequest = async (
  id: number,
): Promise<{ ok: boolean; message: string }> =>
  (await httpClient.delete(`${ENDP_FACTORY_PRODUCTS}/${id}`)).data;

export const getCategoriesRequest = async (): Promise<CatalogItem[]> =>
  (await httpClient.get(ENDP_CATALOG_CATEGORIES)).data;
export const getSizesRequest = async (): Promise<CatalogItem[]> =>
  (await httpClient.get(ENDP_CATALOG_SIZES)).data;
export const getColorsRequest = async (): Promise<CatalogItem[]> =>
  (await httpClient.get(ENDP_CATALOG_COLORS)).data;
/** Narx toifalari chegaralari (kategoriya böyiça) */
export const getPriceTiersRequest = async (): Promise<PriceTiersInfo> =>
  (await httpClient.get('/product/price-tiers')).data;

/** Rasm yuklash: serverdagi /upload (har qanday kirgan foydalanuvchi tokeni bilan) */
export const uploadImageRequest = async (file: File): Promise<string> => {
  const form = new FormData();
  form.append('image', file);
  const res = await httpClient.post(ENDP_UPLOAD, form, { timeout: 60_000 });
  return res.data.url as string;
};

/** Qoldiqni yangilaş — mahsulot qayta tekşiruvga ketmaydi */
export const updateStockRequest = async ({
  id,
  stock,
}: {
  id: number;
  stock: StockInput[];
}): Promise<{ ok: boolean; message: string; data: FactoryProduct }> =>
  (await httpClient.put(`${ENDP_FACTORY_PRODUCTS}/${id}/stock`, { stock }))
    .data;
