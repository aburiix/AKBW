import httpClient from '../httpClient';

export interface FactoryBalance {
  /** yetkazilgan sotuv (narx × soni) */
  earned: number;
  /** AKBW komissiyasi (so'mda) */
  commission: number;
  /** brendga tegishli: sotuv − komissiya */
  net: number;
  paid: number;
  /** AKBW qarzi: net − paid */
  debt: number;
}

export interface FactoryBalanceWithRate extends FactoryBalance {
  commission_percent: number;
}

export interface PayoutSummaryRow extends FactoryBalanceWithRate {
  id: number;
  name: string;
  logo: string | null;
  phone: string;
  status: string;
  bank_name: string | null;
  bank_account: string | null;
  bank_mfo: string | null;
  bank_inn: string | null;
  last_payout_at: string | null;
}

export interface Payout {
  id: number;
  amount: number;
  note: string | null;
  admin_name: string | null;
  paid_at: string;
  created_at: string;
}

export const getPayoutSummaryRequest = async (): Promise<{
  ok: boolean;
  data: PayoutSummaryRow[];
  totals: FactoryBalance;
}> => (await httpClient.get('/factory/payouts/summary')).data;

export const getFactoryPayoutsRequest = async (
  id: number,
): Promise<{
  ok: boolean;
  factory: Pick<
    PayoutSummaryRow,
    | 'id'
    | 'name'
    | 'logo'
    | 'phone'
    | 'bank_name'
    | 'bank_account'
    | 'bank_mfo'
    | 'bank_inn'
    | 'commission_percent'
  >;
  balance: FactoryBalanceWithRate;
  payouts: Payout[];
}> => (await httpClient.get(`/factory/${id}/payouts`)).data;

export const createPayoutRequest = async (
  id: number,
  body: { amount: number; note?: string; paid_at?: string },
): Promise<{ ok: boolean; message: string; balance: FactoryBalanceWithRate }> =>
  (await httpClient.post(`/factory/${id}/payouts`, body)).data;

export const deletePayoutRequest = async (
  payoutId: number,
): Promise<{ ok: boolean; message: string }> =>
  (await httpClient.delete(`/factory/payouts/${payoutId}`)).data;
