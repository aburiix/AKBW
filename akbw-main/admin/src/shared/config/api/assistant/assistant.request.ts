import httpClient from '../httpClient';

export interface IAiThreadRow {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  user: { id: string; name: string; lastName: string; phone: string };
  messageCount: number;
  last: { role: 'user' | 'assistant'; text: string; createdAt: string } | null;
}

export interface IAiMessage {
  id: number;
  role: 'user' | 'assistant';
  createdAt: string;
  ui: {
    text: string;
    cards?: { id: number; name: string; price: number; image: string }[];
    size?: { size: string; fit: string; confidence: string; product_name?: string } | null;
  };
}

export const getAiThreads = async (params: { q?: string; page?: number }) =>
  (await httpClient.get('/assistant/admin/threads', { params })).data as {
    data: IAiThreadRow[];
    meta: { total: number; page: number; totalPages: number };
  };

export const getAiThread = async (id: string) =>
  (await httpClient.get(`/assistant/admin/threads/${id}`)).data as {
    thread: { id: string; title: string; createdAt: string; user: IAiThreadRow['user'] & { gender: string; createdAt: string } };
    messages: IAiMessage[];
    memories: { id: number; fact: string; createdAt: string }[];
  };

export interface IAiSettings {
  dailyLimit: number;
  maxDailyLimit: number;
  model: string;
  enabled: boolean;
  replies: { today: number; month: number };
}

export const getAiSettings = async () =>
  (await httpClient.get('/assistant/admin/settings')).data as IAiSettings;

export const setAiSettings = async (body: { dailyLimit: number }) =>
  (await httpClient.put('/assistant/admin/settings', body)).data as { ok: boolean; dailyLimit: number };

// ---------------- Umumiy chat (AI + operator) — Admin → Chatlar ----------------
export type ChatStatus = 'AI' | 'WAITING' | 'OPERATOR' | 'CLOSED';
export type ChatFilter = 'ALL' | ChatStatus | 'PRODUCT';

export interface IChatProduct {
  id: number;
  name: string;
  price: number;
  image: string;
  brand?: string;
}

export interface IChatRow {
  id: string;
  title: string;
  status: ChatStatus;
  ai_enabled: boolean;
  product_id: number | null;
  source: string;
  createdAt: string;
  updatedAt: string;
  operator: string | null;
  user: { id: string; name: string; lastName: string; phone: string };
  messageCount: number;
  unread: boolean;
  last: { role: string; text: string; createdAt: string } | null;
}

export interface IChatMessage {
  id: number;
  role: 'user' | 'assistant' | 'operator' | 'system';
  createdAt: string;
  ui: {
    text: string;
    admin?: string;
    product?: IChatProduct;
    cards?: { id: number; name: string; price: number; image: string }[];
    size?: { size: string; fit: string; confidence: string; product_name?: string } | null;
  };
}

export interface IChatThread {
  id: string;
  title: string;
  status: ChatStatus;
  ai_enabled: boolean;
  product_id: number | null;
  source: string;
  createdAt: string;
  operator: { id: number; name: string } | null;
  user: { id: string; name: string; lastName: string; phone: string; gender: string; createdAt: string; _count?: { orders: number } };
}

export const getChats = async (params: { q?: string; status?: ChatFilter; page?: number }) =>
  (
    await httpClient.get('/assistant/admin/threads', {
      params: { ...params, status: params.status === 'ALL' ? undefined : params.status },
    })
  ).data as {
    counts: Record<ChatFilter, number>;
    data: IChatRow[];
    meta: { total: number; page: number; totalPages: number };
  };

export const getChat = async (id: string) =>
  (await httpClient.get(`/assistant/admin/threads/${id}`)).data as {
    thread: IChatThread;
    messages: IChatMessage[];
    memories: { id: number; fact: string; createdAt: string }[];
  };

export const sendChatMessage = async (id: string, text: string) =>
  (await httpClient.post(`/assistant/admin/threads/${id}/messages`, { text })).data as { ok: boolean; message: IChatMessage };

export const updateChat = async (id: string, body: { ai_enabled?: boolean; status?: 'CLOSED' }) =>
  (await httpClient.patch(`/assistant/admin/threads/${id}`, body)).data as { ok: boolean };

export const getChatCounts = async () =>
  (await httpClient.get('/assistant/admin/chat-counts')).data as { ok: boolean; waiting: number };
