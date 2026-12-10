import type { IProductBrand } from '../brand/brand.model';

export interface ICategory {
  id: number;
  name: string;
  parentId?: number | null;
  children?: ICategory[];
  createdAt: string;
  updatedAt: string;
}

export interface ISize {
  id: number;
  name: string;
}

export interface IColor {
  id: number;
  name: string;
}

export interface IProduct {
  id: number;
  name: string;
  description: string;
  price: number;
  product_images: string[];
  categories: ICategory[];
  sizes: ISize[];
  colors: IColor[];
  weight: number;
  volume_x: number;
  volume_y: number;
  volume_z: number;
  createdAt: string;
  updatedAt: string;
  rating: number;
  discount: number;
  /** sotuvchi brend (AKBW o'z mahsulotida — null) */
  brand?: IProductBrand | null;
  /** qoldiq: har bir ölçam × rang uçun neçta bor (bo'sh — qoldiq kuzatilmaydi) */
  stock?: { sizeId: number | null; colorId: number | null; available: number }[];
  /** false — hammasi tugagan; null — qoldiq kuzatilmaydi */
  in_stock?: boolean | null;
}

export interface IProductListResponse {
  data: IProduct[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface IProductFilters {
  page?: number;
  limit?: number;
  q?: string;
  category_id?: string;
  color_id?: string;
  size_id?: string;
  min_price?: number;
  max_price?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  /** faqat shu brend mahsulotlari */
  brand_id?: number;
}

export interface IRecommendedProductsResponse {
  newest: IProduct[];
  mostSold: IProduct[];
}
