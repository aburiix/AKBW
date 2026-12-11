import type { Metadata } from 'next';
import { routing } from '@/shared/config/i18n/routing';
import { PRODUCT_INFO } from '@/shared/constants/data';

// Google'da chiqadigan sarlavha va tavsiflar — bitta joyda, 3 tilda.
// AKBW — marketpleys (turli brendlar öz kiyimini sotadi), öz brendi emas.

export const SITE_URL = PRODUCT_INFO.url;

type Lang = 'uz' | 'ru' | 'en';
type Page =
  | 'home'
  | 'new'
  | 'best'
  | 'filters'
  | 'brands'
  | 'about'
  | 'contact'
  | 'search'
  | 'cart'
  | 'privacy'
  | 'terms'
  | 'tryon';

type Text = { title: string; description: string };

const TEXT: Record<Lang, Record<Page, Text>> = {
  uz: {
    home: {
      title: 'AKBW — O‘zbekistondagi kiyim-kechak savdo platformasi',
      description:
        'AKBW — kiyim-kechak savdosiga ixtisoslashgan marketplace. Turli sotuvchilar, do‘konlar va brendlarning kiyimlarini bir platformada toping.',
    },
    new: {
      title: 'Yangi kelganlar',
      description:
        "AKBW'ga yangi qöşilgan kiyimlar: turli brendlarning sönggi kolleksiyalari. Har kuni yangilanadi.",
    },
    best: {
      title: 'Eng köp sotilganlar',
      description:
        "AKBW'da eng köp sotilayotgan va xaridorlar yoqtirgan kiyimlar — barça brendlar böyiça.",
    },
    filters: {
      title: 'Katalog — barça kiyimlar',
      description:
        'AKBW katalogi: kiyim, poyabzal va aksessuarlarni brend, ölçam, rang va narx böyiça tanlang.',
    },
    brands: {
      title: 'Brendlar',
      description:
        "AKBW'da sotilayotgan barça kiyim brendlari. Har bir brend sahifasida uning töliq kolleksiyasi.",
    },
    about: {
      title: 'Biz haqimizda',
      description:
        'AKBW — Özbekistonda taşkil topgan kiyim marketpleysi: brendlar va xaridorlarni bir platformada boğlaydi.',
    },
    contact: {
      title: 'Aloqa',
      description:
        'AKBW bilan boğlaniş: buyurtma, yetkazib beriş va hamkorlik böyiça savollar uçun.',
    },
    search: {
      title: 'Qidiruv',
      description: "AKBW'da kiyim va brendlarni qidiriş.",
    },
    cart: { title: 'Savat', description: 'Savatdagi mahsulotlar.' },
    privacy: {
      title: 'Maxfiylik siyosati',
      description:
        "AKBW foydalanuvçilarining şaxsiy ma'lumotlari qanday himoya qilinadi.",
    },
    terms: {
      title: 'Foydalaniş şartlari',
      description: 'AKBW platformasidan foydalaniş qoidalari va şartlari.',
    },
    tryon: {
      title: 'Kiyib köriş (AI)',
      description:
        "Kiyimni sun'iy intellekt yordamida öz suratingizda kiyib köring.",
    },
  },
  ru: {
    home: {
      title: 'AKBW — маркетплейс одежды в Узбекистане',
      description:
        'AKBW — маркетплейс, специализирующийся на одежде. Одежда разных продавцов, магазинов и брендов на одной платформе.',
    },
    new: {
      title: 'Новинки',
      description:
        'Новые поступления на AKBW: свежие коллекции разных брендов. Обновляется каждый день.',
    },
    best: {
      title: 'Хиты продаж',
      description:
        'Самые продаваемые и популярные товары AKBW — по всем брендам.',
    },
    filters: {
      title: 'Каталог — вся одежда',
      description:
        'Каталог AKBW: выбирайте одежду, обувь и аксессуары по бренду, размеру, цвету и цене.',
    },
    brands: {
      title: 'Бренды',
      description:
        'Все бренды одежды на AKBW. На странице каждого бренда — его полная коллекция.',
    },
    about: {
      title: 'О нас',
      description:
        'AKBW — маркетплейс одежды из Узбекистана: соединяет бренды и покупателей на одной платформе.',
    },
    contact: {
      title: 'Контакты',
      description:
        'Связаться с AKBW: вопросы по заказам, доставке и сотрудничеству.',
    },
    search: { title: 'Поиск', description: 'Поиск одежды и брендов на AKBW.' },
    cart: { title: 'Корзина', description: 'Товары в корзине.' },
    privacy: {
      title: 'Политика конфиденциальности',
      description: 'Как AKBW защищает персональные данные пользователей.',
    },
    terms: {
      title: 'Условия использования',
      description: 'Правила и условия использования платформы AKBW.',
    },
    tryon: {
      title: 'Виртуальная примерка (AI)',
      description: 'Примерьте одежду на своё фото с помощью ИИ.',
    },
  },
  en: {
    home: {
      title: 'AKBW — clothing marketplace in Uzbekistan',
      description:
        'AKBW is a marketplace dedicated to clothing. Find clothes from many sellers, shops and brands on one platform.',
    },
    new: {
      title: 'New arrivals',
      description:
        'Just added on AKBW: the latest collections from many brands. Updated daily.',
    },
    best: {
      title: 'Best sellers',
      description:
        'The most popular and best-selling items on AKBW across all brands.',
    },
    filters: {
      title: 'Catalog — all clothing',
      description:
        'AKBW catalog: filter clothing, shoes and accessories by brand, size, color and price.',
    },
    brands: {
      title: 'Brands',
      description:
        'All clothing brands selling on AKBW, each with its full collection.',
    },
    about: {
      title: 'About us',
      description:
        'AKBW is a fashion marketplace from Uzbekistan connecting brands and shoppers on one platform.',
    },
    contact: {
      title: 'Contact',
      description:
        'Contact AKBW about orders, delivery or partnering as a brand.',
    },
    search: {
      title: 'Search',
      description: 'Search clothing and brands on AKBW.',
    },
    cart: { title: 'Cart', description: 'Items in your cart.' },
    privacy: {
      title: 'Privacy policy',
      description: 'How AKBW protects the personal data of its users.',
    },
    terms: {
      title: 'Terms of use',
      description: 'Rules and terms for using the AKBW platform.',
    },
    tryon: {
      title: 'Virtual try-on (AI)',
      description: 'Try clothes on your own photo with AI.',
    },
  },
};

const OG_LOCALE: Record<Lang, string> = {
  uz: 'uz_UZ',
  ru: 'ru_RU',
  en: 'en_US',
};

const lang = (locale: string): Lang =>
  (['uz', 'ru', 'en'] as const).includes(locale as Lang)
    ? (locale as Lang)
    : 'uz';

export function seoText(locale: string, page: Page): Text {
  return TEXT[lang(locale)][page];
}

/** /uz/new, /ru/new, … + x-default (uz) */
export function localeAlternates(locale: string, path: string) {
  const p = path === '/' ? '' : path;
  return {
    canonical: `${SITE_URL}/${lang(locale)}${p}`,
    languages: {
      ...Object.fromEntries(
        routing.locales.map((l) => [l, `${SITE_URL}/${l}${p}`]),
      ),
      'x-default': `${SITE_URL}/uz${p}`,
    },
  };
}

type BuildArgs = {
  locale: string;
  path: string; // '/', '/new', '/product/12'
  title: string; // töliq sarlavha (shablonsiz)
  description: string;
  images?: string[];
  noindex?: boolean;
};

export function buildMetadata({
  locale,
  path,
  title,
  description,
  images,
  noindex,
}: BuildArgs): Metadata {
  const alternates = localeAlternates(locale, path);
  const imgs = images?.length ? images : [PRODUCT_INFO.logo];
  return {
    title: { absolute: title },
    description,
    metadataBase: new URL(SITE_URL),
    alternates,
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      type: 'website',
      locale: OG_LOCALE[lang(locale)],
      url: alternates.canonical,
      title,
      description,
      siteName: PRODUCT_INFO.name,
      images: imgs.map((url) => ({ url, alt: title })),
    },
    twitter: {
      card: images?.length ? 'summary_large_image' : 'summary',
      title,
      description,
      images: imgs.slice(0, 1),
    },
  };
}

/** Statik sahifa: "Yangi kelganlar — AKBW" */
export function pageMetadata(
  locale: string,
  page: Page,
  path: string,
  opts: { noindex?: boolean } = {},
): Metadata {
  const t = seoText(locale, page);
  return buildMetadata({
    locale,
    path,
    title: page === 'home' ? t.title : `${t.title} — ${PRODUCT_INFO.name}`,
    description: t.description,
    noindex: opts.noindex,
  });
}

/** Bosh sahifadagi Organization + WebSite JSON-LD (Google'da nom va logotip uçun) */
export function siteJsonLd(locale: string) {
  const t = seoText(locale, 'home');
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: PRODUCT_INFO.name,
      alternateName: PRODUCT_INFO.fullName,
      url: SITE_URL,
      logo: `${SITE_URL}${PRODUCT_INFO.logo}`,
      description: t.description,
      sameAs: [PRODUCT_INFO.socials.telegram, PRODUCT_INFO.socials.instagram],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      name: PRODUCT_INFO.name,
      url: SITE_URL,
      inLanguage: ['uz', 'ru', 'en'],
      publisher: { '@id': `${SITE_URL}/#organization` },
      potentialAction: {
        '@type': 'SearchAction',
        target: {
          '@type': 'EntryPoint',
          urlTemplate: `${SITE_URL}/${lang(locale)}/search?q={search_term_string}`,
        },
        'query-input': 'required name=search_term_string',
      },
    },
  ];
}
