import httpClient from '../httpClient';

export interface IHomeIntroLang {
  kicker: string;
  title: string;
  text: string;
  points: [string, string, string];
}
export interface IHomeIntro {
  uz?: IHomeIntroLang;
  ru?: IHomeIntroLang;
  en?: IHomeIntroLang;
  /** juftlik örnidagi fonsiz PNG ('' — standart rasm) */
  image?: string;
}

/** Admin → Tizim → «AKBW haqida» da yozilgan matnlar (bo'sh maydon — standart tarjima) */
export const getHomeIntroRequest = async (): Promise<IHomeIntro> =>
  (await httpClient.get('/site-content/home-intro')).data?.data ?? {};
