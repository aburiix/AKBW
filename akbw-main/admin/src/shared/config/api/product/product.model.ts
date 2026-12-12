export type ProductGender = 'FEMALE' | 'MALE' | 'UNISEX';
export type AgeGroup = 'BABY' | 'TODDLER' | 'KID' | 'TEEN' | 'ADULT';

export const GENDER_LABEL: Record<ProductGender, string> = {
  FEMALE: 'Ayollar / qizlar',
  MALE: 'Erkaklar / öğil bolalar',
  UNISEX: 'Uniseks',
};
export const AGE_LABEL: Record<AgeGroup, string> = {
  BABY: 'Çaqaloq 0–2',
  TODDLER: 'Kiçik bola 2–7',
  KID: 'Bola 7–12',
  TEEN: 'Ösmir 12–17',
  ADULT: 'Kattalar 18+',
};

interface IProductTranslation {
  name: string;
  description: string;
  lang: string;
}

export interface ICreateProduct {
  price: number;
  product_images: string[];
  categories: number[];
  sizes: number[];
  colors: number[];
  translations: IProductTranslation[];
  discount?: number;
  type?: 'SELF' | 'FACTORY';
  factory_id?: number | null;
  weight: number;
  volume_x: number;
  volume_y: number;
  volume_z: number;
  /** kim uchun; yuborilmasa server kategoriyadan taxmin qiladi */
  gender?: ProductGender | null;
  age_groups?: AgeGroup[];
  /** yaratishda: Telegram kanalga ham yuborilsinmi */
  post_to_channel?: boolean;
}

export interface ICreateCategoryTranslation {
  name: string;
  lang: string;
}

export interface ICreateCategory {
  translations: ICreateCategoryTranslation[];
}

export type IUpdateProduct = { id: number } & Partial<ICreateProduct>;

export interface ICategory {
  id: number;
  name: string;
  parentId?: number | null;
  children?: ICategory[];
  createdAt: string;
  updatedAt: string;
}

export interface IProduct {
  id: number;
  name: string;
  description: string;
  price: number;
  product_images: string[];
  categories: ICategory[];
  sizes: any[];
  colors: any[];
  type: 'SELF' | 'FACTORY';
  factory_id?: number | null;
  weight: number;
  volume_x: number;
  volume_y: number;
  volume_z: number;
  gender?: ProductGender | null;
  age_groups?: AgeGroup[];
  createdAt: string;
  updatedAt: string;
  /** Telegram kanaldagi post (yuborilgan bo'lsa) */
  channel_message_id?: number | null;
  channel_posted_at?: string | null;
  /** DRAFT — importdan kelgan qoralama (saytda ko'rinmaydi) */
  status?: 'DRAFT' | 'PUBLISHED';
  source_price?: number | null;
  source_currency?: string | null;
  actual_product_link?: string;
  /** Brend mahsulotini admin rad etgan sabab (status DRAFT) */
  reject_reason?: string | null;
  /** Mahsulot egasi — brend (o'zi kabinetdan qo'shgan yoki admin biriktirgan) */
  factory?: { id: number; name: string } | null;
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
  categoryId?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  /** ALL — hammasi (qoralamalar ham), DRAFT — faqat qoralamalar */
  status?: 'ALL' | 'DRAFT' | 'PUBLISHED' | 'REJECTED';
  /** akbw — faqat AKBW'ning özi (brendsiz) mahsulotlari */
  owner?: 'akbw';
}

/** Import sozlamalari (narx formulasi va AI) */
export interface IImportSettings {
  cny_rate: number;
  usd_rate: number;
  cargo_per_kg: number;
  default_weight: number;
  markup_percent: number;
  round_to: number;
  max_images: number;
  ai_enabled: boolean;
  style_notes: string;
}
