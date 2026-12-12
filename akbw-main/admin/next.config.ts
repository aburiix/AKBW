import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

// Suppress DEP0169: url.parse() behavior is not standardized
const originalEmit = process.emit;
// @ts-expect-error - process.emit types are complex
process.emit = (name: any, data: any, ...args: any[]) => {
  if (
    name === 'warning' &&
    typeof data === 'object' &&
    data?.name === 'DeprecationWarning' &&
    data.message.includes('url.parse()')
  ) {
    return false;
  }
  return (originalEmit as any).apply(process, [name, data, ...args]);
};

const nextConfig: NextConfig = {
  /* config options here */
  devIndicators: false,
  // Docker uchun ixcham server (node_modules'siz) — image kichik, ishga tushish tez
  output: 'standalone',
  // Katta kutubxonalardan faqat ishlatilgan ikonka/komponentlar bundle'ga kiradi
  experimental: {
    optimizePackageImports: ['lucide-react', '@tabler/icons-react', 'recharts', 'dayjs'],
  },
  poweredByHeader: false,
  // Lokal sinov (bir Wi-Fi'da telefondan): AKBW_DEV_PROXY=1 bo'lsa so'rovlar
  // shu server orqali api.akbw.uz ga uzatiladi — CORS'ga LAN manzil qo'shish shart emas
  allowedDevOrigins: ['192.168.*.*', '*.local'],
  async rewrites() {
    if (!process.env.AKBW_DEV_PROXY) return [];
    return [{ source: '/akbw-api/:path*', destination: 'https://api.akbw.uz/api/:path*' }];
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
};
const withNextIntl = createNextIntlPlugin({
  requestConfig: './src/shared/config/i18n/request.ts',
  experimental: {
    createMessagesDeclaration: './src/shared/config/i18n/messages/uz.json',
  },
});

export default withNextIntl(nextConfig);
