import httpClient from '../httpClient';
import { ENDP_FACTORY_AUTH } from '../URLs';

export const registerFactoryRequest = async (data: any) => {
  return (await httpClient.post(`${ENDP_FACTORY_AUTH}/register`, data)).data;
};

export const loginFactoryRequest = async (data: any) => {
  return (await httpClient.post(`${ENDP_FACTORY_AUTH}/login`, data)).data;
};

export const getMeFactoryRequest = async () => {
  return (await httpClient.get(`${ENDP_FACTORY_AUTH}/me`)).data;
};

/** Verifikatsiya = komissiya şartnomasi (Didox, ERI). Imzolanmaguncha mahsulot sotuvga çiqmaydi */
export interface FactoryVerification {
  verified: boolean;
  signed_at: string | null;
  contract_number: string | null;
  requested_at: string | null;
  /** şartnoma uçun yetişmayotgan rekvizitlar */
  requisites_missing: string[];
}

export const requestContractRequest = async (): Promise<{
  ok: boolean;
  message: string;
  verification?: FactoryVerification;
}> => (await httpClient.post(`${ENDP_FACTORY_AUTH}/contract-request`)).data;

export interface FactoryProfile {
  id: number;
  name: string;
  login: string;
  phone: string;
  address: string;
  status: 'PENDING' | 'ACTIVE' | 'REJECTED' | 'BLOCKED';
  payment_type: 'MONTH' | 'THREEMONTH' | 'SIXMONTH' | 'YEAR';
  bts_region_code: string;
  bts_city_code: string;
  bts_branch_code: string;
  bank_name: string | null;
  bank_account: string | null;
  bank_mfo: string | null;
  bank_inn: string | null;
  logo: string | null;
  description: string | null;
  createdAt: string;
}

/** Keyingi o'zgartirish mumkin bo'lgan sana (ISO); null — hozir mumkin */
export interface FactoryLimits {
  name: string | null;
  logo: string | null;
  login: string | null;
  password: string | null;
}

export interface FactoryStats {
  products: number;
  published: number;
  orders: number;
  workers: number;
}

export const updateProfileRequest = async (
  data: Partial<Record<string, string>>,
): Promise<{
  ok: boolean;
  message: string;
  factory: FactoryProfile;
  profile_missing: string[];
  limits: FactoryLimits;
}> => {
  return (await httpClient.patch(`${ENDP_FACTORY_AUTH}/me`, data)).data;
};

export const changePasswordRequest = async (data: {
  current_password: string;
  new_password: string;
}): Promise<{ ok: boolean; message: string; token: string }> => {
  return (await httpClient.post(`${ENDP_FACTORY_AUTH}/password`, data)).data;
};

export const changeLoginRequest = async (data: {
  new_login: string;
  current_password: string;
}): Promise<{
  ok: boolean;
  message: string;
  factory: FactoryProfile;
  limits: FactoryLimits;
}> => {
  return (await httpClient.post(`${ENDP_FACTORY_AUTH}/login-change`, data))
    .data;
};

type BtsItem = { code: string; name: string; address?: string };
const items = (r: any): BtsItem[] => r?.data?.items ?? [];

export const getBtsRegionsRequest = async () =>
  items((await httpClient.get('/delivery/regions')).data);
export const getBtsCitiesRequest = async (regionCode: string) =>
  items(
    (await httpClient.get('/delivery/cities', { params: { regionCode } })).data,
  );
export const getBtsBranchesRequest = async (
  regionCode: string,
  cityCode: string,
) =>
  items(
    (
      await httpClient.get('/delivery/branches', {
        params: { regionCode, cityCode },
      })
    ).data,
  );
