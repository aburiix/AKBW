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
  // Lokal sinov (telefondan): NEXT_PUBLIC_AKBW_DEV_PROXY=1 bo'lsa /akbw-api → api.akbw.uz
  allowedDevOrigins: ['192.168.*.*', '*.local'],
  async rewrites() {
    if (!process.env.NEXT_PUBLIC_AKBW_DEV_PROXY) return [];
    return [{ source: '/akbw-api/:path*', destination: 'https://api.akbw.uz/api/:path*' }];
  },
  output: 'standalone',};

const withNextIntl = createNextIntlPlugin({
  requestConfig: './src/shared/config/i18n/request.ts',
  experimental: {
    createMessagesDeclaration: './src/shared/config/i18n/messages/uz.json',
  },
});

export default withNextIntl(nextConfig);
