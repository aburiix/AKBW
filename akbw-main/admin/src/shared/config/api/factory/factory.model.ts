import { IShipmnet } from '../order/order.model';
import { IProduct } from '../product/product.model';

export enum PaymentDateForFactories {
  MONTH = 'MONTH',
  THREEMONTH = 'THREEMONTH',
  SIXMONTH = 'SIXMONTH',
  YEAR = 'YEAR',
}

export interface IWorker {
  id: number;
  factory: number;
  factory_id: number;
  name: string;
  phone: string;
  role: string;
  tg_id: string;
  createdAt: Date;
  updatedAt: Date;
}

/** PENDING — o'zi ro'yxatdan o'tgan, tasdiq kutmoqda; ACTIVE — kabinet ochiq */
export type FactoryStatus = 'PENDING' | 'ACTIVE' | 'REJECTED' | 'BLOCKED';

export interface IFactory {
  id: number;
  name: string;
  status: FactoryStatus;
  reject_reason?: string | null;
  products: IProduct[];
  createdAt: Date;
  updatedAt: Date;
  payment_type: PaymentDateForFactories;
  /** AKBW komissiyasi, % (standart 5) */
  commission_percent?: number;
  phone: string;
  address: string;
  workers: IWorker[];
  bts_region_code: string;
  bts_city_code: string;
  bts_branch_code: string;
  login: string;
  password: string;
  bank_name?: string;
  bank_account?: string;
  bank_mfo?: string;
  bank_inn?: string;
  shipments: IShipmnet[];
  /** Login-parol SMS bilan yuborilgan vaqt */
  credentials_sent_at?: string | null;
  /** Verifikatsiya: komissiya şartnomasi imzolangan vaqt (Didox) */
  contract_signed_at?: string | null;
  contract_number?: string | null;
  /** Brend kabinetdan şartnoma söragan vaqt */
  contract_requested_at?: string | null;
  /** Faoliyat şakli (röyxatda tanlanadi); STIR/JŞŞIR — bank_inn */
  legal_type?: 'MCHJ' | 'YATT' | 'JISMONIY' | null;
  /** MÇJ — korxona nomi; YATT / jismoniy şaxs — F.I.Ş. */
  legal_name?: string | null;
  /** MÇJ direktori */
  director_name?: string | null;
  /** Jismoniy şaxs pasporti — niqoblangan (AA*****67); töliq — Excel eksportda */
  passport_masked?: string | null;
  /** Jismoniy şaxs «özini özi band qilgan» deb tasdiqlagan */
  self_employed?: boolean;
  /** Oferta roziligi vaqti */
  terms_accepted_at?: string | null;
}

/** Ariza tasdiqlanganda / qayta yuborilganda: login-parol SMS natijasi */
export interface IssuedCredentials {
  login: string;
  phone: string;
  sms_sent: boolean;
  /** faqat SMS ketmaganda — brendga özingiz yetkazing */
  password?: string;
  sms_error?: string;
}

export interface ICreateFactory {
  name: string;
  phone: string;
  address: string;
  bts_region_code: string;
  bts_city_code: string;
  bts_branch_code: string;
  login: string;
  password: string;
  payment_type: PaymentDateForFactories;
  /** AKBW komissiyasi, % (0–50) */
  commission_percent: number;
  /** Faoliyat şakli — majburiy */
  legal_type?: 'MCHJ' | 'YATT' | 'JISMONIY' | '';
}

export interface IFactoryListResponse {
  ok: boolean;
  data: IFactory[];
}
