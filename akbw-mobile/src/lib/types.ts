export interface Named {
  id: number;
  name: string;
}

export interface Category extends Named {
  parentId?: number | null;
  children?: Category[];
}

export interface Product {
  id: number;
  name: string;
  description: string;
  price: number;
  discount: number;
  product_images: string[];
  categories: Category[];
  sizes: Named[];
  colors: Named[];
  rating: number | null;
  /** faol brend (hamkor) — bo'lmasa null */
  brand?: ProductBrand | null;
  /** qoldiq: o'lcham × rang bo'yicha nechta bor (bo'sh — kuzatilmaydi) */
  stock?: { sizeId: number | null; colorId: number | null; available: number }[];
  /** false — hammasi tugagan; null — kuzatilmaydi */
  in_stock?: boolean | null;
  /** kim uchun: jins (uniseks — hamma) */
  gender?: 'FEMALE' | 'MALE' | 'UNISEX' | null;
  /** yosh guruhlari */
  age_groups?: ('BABY' | 'TODDLER' | 'KID' | 'TEEN' | 'ADULT')[];
  /** narx toifasi — narxdan avtomatik */
  price_tier?: 'BUDGET' | 'MID' | 'PREMIUM' | null;
}

export interface ProductBrand {
  id: number;
  name: string;
  /** URL qismi: 12-kip-wear */
  slug: string;
  logo: string | null;
  /** BRAND — rasmiy brend (MChJ / YATT), PERSON — jismoniy shaxs */
  seller_type?: 'BRAND' | 'PERSON';
}

export interface Brand extends ProductBrand {
  description: string | null;
  since: string;
  products: number;
  rating: number | null;
  reviews: number;
}

export interface BrandListItem extends Brand {
  covers: string[];
}

export interface BrandDetails extends Brand {
  categories: { id: number; name: string; count: number }[];
}

export type BrandSort = 'popular' | 'new' | 'az';

export interface ProductList {
  data: Product[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

export interface User {
  id: string;
  phone: string;
  name: string;
  lastName: string;
  gender: string;
  profile_picture?: string | null;
  birthDate?: string | null;
  region?: string | null;
  district?: string | null;
  email?: string | null;
  referralCode?: string;
  availableBonus?: number;
  reviews?: { id: number; rating: number; comment: string; product_id: number; createdAt: string }[];
  /** byudjet: qulay narx toifalari (bo'sh — hammasi) */
  budget_tiers?: ('BUDGET' | 'MID' | 'PREMIUM')[];
}

export type FamilyRelation = 'SPOUSE' | 'CHILD' | 'PARENT' | 'OTHER';

/** «Oilam» a'zosi (is_self — mijozning o'zi) */
export interface FamilyMember {
  id: number;
  is_self: boolean;
  name: string;
  relation: FamilyRelation | null;
  gender: 'FEMALE' | 'MALE';
  birth_year: number | null;
  birth_month: number | null;
  height_cm: number | null;
  chest_cm: number | null;
  waist_cm: number | null;
  hips_cm: number | null;
  clothing_size: string | null;
  shoe_size: string | null;
  /** "AKBW" — VIP menejer o'lchagan */
  measured_by: string | null;
  measured_at: string | null;
}

export type FamilyMemberInput = Partial<Omit<FamilyMember, 'id' | 'measured_by' | 'measured_at'>>;

export interface BtsPlace {
  code: string;
  name: string;
}

export interface BtsBranch extends BtsPlace {
  regionCode: string;
  cityCode: string;
  address: string;
  lat_long: string;
  phone: string;
  video_link: string;
  working_hours: Record<number, string | null>;
}

export interface BtsList<T> {
  status: boolean;
  message: string;
  data: { items: T[] };
}

export type OrderState = 'REVIEW' | 'PENDING' | 'PAID' | 'SENT' | 'CANCELLED';

export interface Translation {
  lang: string;
  name: string;
}

export interface OrderItem {
  id: number;
  productId: number;
  quantity: number;
  price: number;
  product?: { id: number; name?: string; product_images?: string[]; translations?: Translation[] };
  size?: { name?: string; translations?: Translation[] } | null;
  color?: { name?: string; translations?: Translation[] } | null;
}

export interface Order {
  id: number;
  state: OrderState;
  total_price: number;
  createdAt: string;
  orderItems: OrderItem[];
}

export interface AssistantProduct {
  id: number;
  name: string;
  price: number;
  image: string;
  sizes: string[];
  colors: string[];
}

export interface AssistantSize {
  size: string;
  confidence: 'high' | 'medium';
  between_sizes: boolean;
  fit: 'tight' | 'regular' | 'loose';
  product_id: number | null;
  product_name?: string;
}

export interface AssistantUi {
  text: string;
  cards?: AssistantProduct[];
  size?: AssistantSize | null;
  /** operator xabari — xodim ismi */
  admin?: string;
  /** «Savol berish» — mahsulot kartochkasi */
  product?: { id: number; name: string; price: number; image: string; brand?: string };
}
export type ChatRole = 'user' | 'assistant' | 'operator' | 'system';
export type ChatStatus = 'AI' | 'WAITING' | 'OPERATOR' | 'CLOSED';
export interface ChatThreadInfo {
  id: string;
  title: string;
  status: ChatStatus;
  ai_enabled: boolean;
  operator: string | null;
}
export interface ChatRow {
  id: number;
  role: ChatRole;
  ui: AssistantUi;
  createdAt: string;
}

export interface AssistantMe {
  ok: boolean;
  enabled: boolean;
  limit: number;
  left: number;
  memories: { id: number; fact: string }[];
  threads: { id: string; title: string; updatedAt: string }[];
}

export interface TryOnItem {
  id: string;
  productId: number;
  resultUrl: string;
  createdAt: string;
}

export interface TryOnMe {
  ok: boolean;
  enabled: boolean;
  limit: number;
  left: number;
  items: TryOnItem[];
}

export interface StyleItem {
  id: number;
  image: string;
  categoryId: number;
  category?: { id: number; name: string } | null;
}

export interface Review {
  id: number;
  rating: number;
  comment: string;
  product_id: number;
  user?: { id: string; name: string; lastName: string; profile_picture?: string } | null;
  createdAt: string;
}

export interface ChatMessage {
  id: number;
  chat_id: number;
  sender_id: string | null;
  message: string;
  photo?: string;
  createdAt: string;
}

export interface Chat {
  id: number;
  user_id: string;
  messages: ChatMessage[];
}
