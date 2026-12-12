import httpClient from '../httpClient';

export type IntroLang = 'uz' | 'ru' | 'en';
export interface IHomeIntroLang {
  kicker: string;
  title: string;
  text: string;
  points: [string, string, string];
}
/** image — juftlik örnidagi fonsiz PNG manzili ('' — standart rasm) */
export type IHomeIntro = Record<IntroLang, IHomeIntroLang> & { image: string };
export interface IHomeIntroLimits {
  kicker: number;
  title: number;
  text: number;
  point: number;
}

export const getHomeIntro = async () =>
  (await httpClient.get('/site-content/admin/home-intro')).data as {
    ok: boolean;
    data: IHomeIntro;
    limits: IHomeIntroLimits;
  };

export const setHomeIntro = async (body: IHomeIntro) =>
  (await httpClient.put('/site-content/admin/home-intro', body)).data as {
    ok: boolean;
    data: IHomeIntro;
  };

/** Faqat fonsiz PNG; server şaffof çetlarni qirqib, standart rasm ölçamiga joylaydi va darhol saqlaydi */
export const uploadHomeIntroImage = async (file: File) => {
  const fd = new FormData();
  fd.append('image', file);
  return (
    await httpClient.post('/site-content/admin/home-intro/image', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  ).data as { ok: boolean; data: IHomeIntro; width: number; height: number };
};
