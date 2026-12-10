import httpClient from '../httpClient';

const BASE = '/factory/me';

export interface ConnectedTelegram {
  id: number;
  name: string;
  username: string | null;
  connected_at: string;
}

export interface MessengerInfo {
  ok: boolean;
  bot: { username: string | null; url: string | null };
  code: string;
  link: string | null;
  connected: ConnectedTelegram[];
}

export interface FactoryNotification {
  id: number;
  type: string;
  title: string;
  body: string;
  link: string | null;
  read_at: string | null;
  createdAt: string;
}

export const getMessengerRequest = async (): Promise<MessengerInfo> =>
  (await httpClient.get(`${BASE}/messenger`)).data;

export const resetMessengerRequest = async (): Promise<{
  ok: boolean;
  message: string;
  code: string;
  link: string | null;
}> => (await httpClient.post(`${BASE}/messenger/reset`)).data;

export const disconnectTelegramRequest = async (id: number) =>
  (await httpClient.delete(`${BASE}/messenger/${id}`)).data;

export const getNotificationsRequest = async (): Promise<{
  ok: boolean;
  data: FactoryNotification[];
  unread: number;
}> => (await httpClient.get(`${BASE}/notifications`)).data;

export const readNotificationsRequest = async (ids?: number[]) =>
  (await httpClient.post(`${BASE}/notifications/read`, { ids })).data;

export interface MyPayouts {
  ok: boolean;
  balance: {
    /** yetkazilgan sotuv (narx × soni) */
    earned: number;
    /** AKBW komissiyasi, % va so'mda */
    commission_percent: number;
    commission: number;
    /** brendga tegishli: sotuv − komissiya */
    net: number;
    paid: number;
    debt: number;
  };
  payouts: {
    id: number;
    amount: number;
    note: string | null;
    paid_at: string;
  }[];
}

export const getMyPayoutsRequest = async (): Promise<MyPayouts> =>
  (await httpClient.get(`${BASE}/payouts`)).data;
