/** Mahsulot ichidagi qisqa brend (faqat faol brend bo'lsa) */
export interface IProductBrand {
  id: number;
  name: string;
  /** URL: 12-kip-wear */
  slug: string;
  logo: string | null;
}

export interface IBrand extends IProductBrand {
  description: string | null;
  since: string;
  /** sotuvdagi mahsulotlar soni */
  products: number;
  rating: number | null;
  reviews: number;
}

export interface IBrandListItem extends IBrand {
  covers: string[];
}

export interface IBrandDetails extends IBrand {
  categories: { id: number; name: string; count: number }[];
}

export type BrandSort = 'popular' | 'new' | 'az';
