import httpClient from '../httpClient';
import {
  FactoryStatus,
  ICreateFactory,
  IFactory,
  IFactoryListResponse,
  IssuedCredentials,
} from './factory.model';
import { ENDP_FACTORY } from '../URLs';

export const createFactoryRequest = async (
  factory: ICreateFactory,
): Promise<{ ok: boolean; factory: IFactory }> => {
  return (await httpClient.post(ENDP_FACTORY, factory)).data;
};

/** Barcha hamkorlar — Excel (server har safar bazadan yangidan tuzadi) */
export const downloadFactoriesExcel = async (): Promise<void> => {
  const res = await httpClient.get(`${ENDP_FACTORY}/export.xlsx`, {
    responseType: 'blob',
  });
  const url = URL.createObjectURL(res.data as Blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `akbw-hamkorlar-${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
};

export const getFactoriesRequest = async (): Promise<IFactoryListResponse> => {
  return (await httpClient.get(ENDP_FACTORY)).data;
};

export const updateFactoryRequest = async (
  id: number,
  factory: ICreateFactory,
): Promise<{ ok: boolean; factory: IFactory }> => {
  return (await httpClient.patch(`${ENDP_FACTORY}/${id}`, factory)).data;
};

export const deleteFactoryRequest = async (
  id: number,
): Promise<{ ok: boolean }> => {
  return (await httpClient.delete(`${ENDP_FACTORY}/${id}`)).data;
};

/** Arizani tasdiqlash / rad etish / bloklash */
export const setFactoryStatusRequest = async (
  id: number,
  status: FactoryStatus,
  reason?: string,
): Promise<{
  ok: boolean;
  factory: IFactory;
  credentials?: IssuedCredentials;
}> => {
  return (
    await httpClient.patch(`${ENDP_FACTORY}/${id}/status`, { status, reason })
  ).data;
};

/** Login-parolni qayta yaratib SMS bilan yuborish */
export const resendCredentialsRequest = async (
  id: number,
): Promise<{ ok: boolean; credentials: IssuedCredentials }> => {
  return (await httpClient.post(`${ENDP_FACTORY}/${id}/credentials`)).data;
};

/** Verifikatsiya: komissiya şartnomasi imzolandi / bekor */
export const setFactoryContractRequest = async (
  id: number,
  body: { signed: boolean; number?: string },
): Promise<{ ok: boolean; factory: IFactory }> => {
  return (await httpClient.patch(`${ENDP_FACTORY}/${id}/contract`, body)).data;
};

/** Admin: bitta sotuvçining töliq profili */
export const getFactoryProfileRequest = async (id: number) =>
  (await httpClient.get(`${ENDP_FACTORY}/${id}/profile`))
    .data as FactoryProfile;

export interface FactoryProfile {
  ok: boolean;
  factory: IFactory & Record<string, any>;
  stats: {
    products: number;
    published: number;
    stock_units: number;
    orders: number;
    items_sold: number;
    last_order_at: string | null;
  };
  balance: {
    earned: number;
    commission: number;
    commission_percent: number;
    net: number;
    paid: number;
    debt: number;
  };
  payouts: {
    id: number;
    amount: number;
    paid_at: string;
    note?: string | null;
  }[];
  products: {
    id: number;
    name: string;
    image: string | null;
    price: number;
    discount: number;
    status: string;
    createdAt: string;
    stock: number;
    sold: number;
  }[];
  recent_items: {
    id: number;
    orderId: number;
    createdAt: string;
    product_id: number;
    product: string;
    size: string | null;
    color: string | null;
    quantity: number;
    price: number;
    item_state: string;
    order_state: string;
  }[];
}
