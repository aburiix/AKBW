import { hasLocale, Locale, NextIntlClientProvider } from 'next-intl';
import QueryProvider from '@/shared/config/react-query/QueryProvider';
import { ThemeProvider } from '@/shared/config/theme-provider';
import { PRODUCT_INFO } from '@/shared/constants/data';
import { routing } from '@/shared/config/i18n/routing';
import { setRequestLocale } from 'next-intl/server';
import { golosText, kenao, didot, futura } from '@/shared/config/fonts';
import TelegramProvider from '@/shared/config/telegram-provider';
import { notFound } from 'next/navigation';
import Footer from '@/widgets/footer/ui';
import Navbar from '@/widgets/navbar/ui';
import type { Metadata } from 'next';
import { ReactNode } from 'react';
import Script from 'next/script';
import FactoryAuthGuard from '@/shared/components/FactoryAuthGuard';
import { Toaster } from 'sonner';
import '../globals.css';


export const metadata: Metadata = {
  title: PRODUCT_INFO.name,
  description: PRODUCT_INFO.description,
  icons: PRODUCT_INFO.favicon,
};

type Props = {
  children: ReactNode;
  params: Promise<{ locale: Locale }>;
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function RootLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  // Enable static rendering
  setRequestLocale(locale);

  return (
    <html lang={locale} suppressHydrationWarning>
      <body className={`${golosText.variable} ${kenao.variable} ${didot.variable} ${futura.variable} font-sans antialiased`}>
        {/* Telegram Mini App: HST bot ichida ochilganda ishlaydi, oddiy brauzerda jim turadi */}
        <Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive" />
        <NextIntlClientProvider locale={locale}>
          <ThemeProvider
            attribute={'class'}
            defaultTheme="dark"
            enableSystem={false}
            disableTransitionOnChange
          >
            <QueryProvider>
              <FactoryAuthGuard>{children}</FactoryAuthGuard>
              <TelegramProvider />
              <Toaster position="top-right" richColors closeButton duration={4000} />
            </QueryProvider>
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
