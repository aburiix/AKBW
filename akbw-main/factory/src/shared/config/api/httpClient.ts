import getLocaleCS from '@/shared/lib/getLocaleCS';
import {
  useFactoryAuthStore
} from '@/features/auth/model/auth.store';
import axios from 'axios';
import {
  getLocale
} from 'next-intl/server';
import {
  LanguageRoutes
} from '../i18n/types';
import {
  BASE_URL
} from './URLs';

const httpClient = axios.create({
  baseURL: BASE_URL,
  timeout: 10000,
});

httpClient.interceptors.request.use(
  async (config) => {
    // Language configs
    let language = LanguageRoutes.UZ;
    try {
      language = (await getLocale()) as LanguageRoutes;
    } catch (e) {
      console.log('error', e);
      language = getLocaleCS() || LanguageRoutes.UZ;
    }

    config.headers['Accept-Language'] = language;

    // Auth token
    if (typeof window !== 'undefined') {
      const token = useFactoryAuthStore.getState().token;
      if (token) {
        config.headers['Authorization'] = `Bearer ${token}`;
      }
    }

    return config;
  },
  (error) => Promise.reject(error),
);

httpClient.interceptors.response.use(
  (response) => response,
  (error) => {
    // Token eskirgan yoki admin brendni bloklagan — kabinetdan chiqarib, kirish sahifasiga
    const status = error?.response?.status;
    const code = error?.response?.data?.code;
    const url: string = error?.config?.url ?? '';
    const isAuthCall = url.includes('/login') || url.includes('/register');
    if (typeof window !== 'undefined' && !isAuthCall && (status === 401 || code === 'FACTORY_INACTIVE')) {
      const { token, logout } = useFactoryAuthStore.getState();
      if (token) {
        logout();
        window.location.href = '/uz/login';
      }
    }
    return Promise.reject(error);
  },
);

export default httpClient;
