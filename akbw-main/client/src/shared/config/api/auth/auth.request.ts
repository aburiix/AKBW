import httpClient from '../httpClient';
import { ENDP_LOGIN, ENDP_REGISTER, ENDP_AUTH_REFRESH } from '../URLs';
import type { LoginRequest, RegisterRequest } from './auth.model';

export const login = (data: LoginRequest) => {
  return httpClient.post(ENDP_LOGIN, data);
};

export const register = (data: RegisterRequest) => {
  return httpClient.post(ENDP_REGISTER, data);
};

export const refreshUserTokenRequest = (refreshToken: string) => {
  return httpClient.post(ENDP_AUTH_REFRESH, { refreshToken });
};

/** Telegram Mini App (do'kon boti): initData bo'yicha SMS kodsiz kiriş */
export const telegramLoginRequest = (initData: string) =>
  httpClient.post('/auth/telegram', { initData });

/** «Raqamni yuboriş»: raqam bazada bor — kiriş, yo'q — röyxatdan ötiş uçun tasdiqlangan raqam */
export const telegramContactRequest = (initData: string, contact: string) =>
  httpClient.post('/auth/telegram/contact', { initData, contact });

/** Kirgan mijozni Telegram akkauntiga bog'laş (buyurtma xabarlari botga kelişi uçun) */
export const telegramLinkRequest = (initData: string) =>
  httpClient.post('/auth/telegram/link', { initData });
