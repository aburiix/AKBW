import localFont from 'next/font/local';

// Shriftlar WOFF2 formatida (OTF/TTF'dan ~3 barobar yengil). Asl fayllar public/fonts'da qoldi.

export const Kenao = localFont({
  src: [
    {
      path: '../../../public/fonts/Kenao.woff2',
      weight: '400',
      style: 'normal',
    },
  ],
  variable: '--font-kenao',
  display: 'swap',
});

export const monsterrat = {
  variable: '--font-montserrat',
  className: 'font-montserrat',
  style: { fontFamily: 'Montserrat, system-ui, -apple-system, sans-serif' },
};

export const Radiant = localFont({
  src: [
    {
      path: '../../../public/fonts/OPTIRadiant-Bold.woff2',
      weight: '700',
      style: 'normal',
    },
  ],
  variable: '--font-radiant',
  display: 'swap',
  // birinchi ekranda ishlatilmaydi — oldindan yuklanmaydi (sahifa tezroq ochiladi)
  preload: false,
});

export const Didot = localFont({
  src: [
    {
      path: '../../../public/fonts/DidotBold.woff2',
      weight: '700',
      style: 'normal',
    },
  ],
  variable: '--font-didot',
  display: 'swap',
});

export const Granjon = localFont({
  src: [
    {
      path: '../../../public/fonts/GranjonRoman.woff2',
      weight: '400',
      style: 'normal',
    },
  ],
  variable: '--font-granjon',
  display: 'swap',
  // birinchi ekranda ishlatilmaydi — oldindan yuklanmaydi (sahifa tezroq ochiladi)
  preload: false,
});

export const Rosan = localFont({
  src: [
    {
      path: '../../../public/fonts/Rosan.woff2',
      weight: '400',
      style: 'normal',
    },
  ],
  variable: '--font-rosan',
  display: 'swap',
  // birinchi ekranda ishlatilmaydi — oldindan yuklanmaydi (sahifa tezroq ochiladi)
  preload: false,
});
