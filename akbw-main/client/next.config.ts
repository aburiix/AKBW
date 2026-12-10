import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const nextConfig: NextConfig = {
  devIndicators: false,
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'api.akbw.uz',
        pathname: '/uploads/**',
      },
      // "**" (har qanday sayt) olib tashlandi: aks holda begonalar serverimizni
      // bepul rasm siqish xizmati sifatida ishlatib, CPU'ni band qilishi mumkin edi.
    ],
    // Siqilgan rasm 30 kun keshda turadi (mahsulot rasmlari nomi har safar yangi)
    minimumCacheTTL: 2592000,
  },
  compress: true,
  poweredByHeader: false,
  output: 'standalone',};

const withNextIntl = createNextIntlPlugin({
  requestConfig: './src/shared/config/i18n/request.ts',
  experimental: {
    createMessagesDeclaration: './src/shared/config/i18n/messages/uz.json',
  },
});

export default withNextIntl(nextConfig);
