import httpClient from '@/shared/config/api/httpClient';
import { ENDP_FACTORY_DASHBOARD } from '@/shared/config/api/URLs';

export type Period = 7 | 30 | 90;
type Kpi = { value: number; prev: number };

export interface FactoryStatsResponse {
  ok: boolean;
  period: { days: Period; from: string; to: string };
  kpi: {
    revenue: Kpi;
    orders: Kpi;
    items: Kpi;
    avg_check: Kpi;
    cancel_rate: Kpi;
  };
  today: { orders: number; revenue: number; items: number; cancelled: number };
  money: {
    /** AKBW brendga qarz: yetkazilgan − komissiya − to'langan */
    balance: number;
    paid: number;
    /** AKBW komissiyasi (so'm va %); eski server javobida bo'lmasligi mumkin */
    commission?: number;
    commission_percent?: number;
    delivered: number;
    in_progress: number;
    cancelled: number;
  };
  stages: {
    new: number;
    preparing: number;
    shipping: number;
    delivered: number;
    cancelled: number;
  };
  series: { date: string; revenue: number; orders: number }[];
  top_products: {
    id: number;
    name: string;
    image: string | null;
    qty: number;
    revenue: number;
  }[];
  catalog: {
    total: number;
    published: number;
    review: number;
    rejected: number;
  };
  reviews: { count: number; avg: number | null };
  telegram: number;
}

export const getFactoryStatsRequest = async (
  days: Period,
): Promise<FactoryStatsResponse> => {
  return (
    await httpClient.get(`${ENDP_FACTORY_DASHBOARD}/stats`, {
      params: { days },
    })
  ).data;
};
