import '../globals.css';
import { inter } from '@/shared/config/fonts';
import { ThemeProvider } from '@/shared/config/theme-provider';
import { hasLocale, Locale, NextIntlClientProvider } from 'next-intl';
import { routing } from '@/shared/config/i18n/routing';
import { notFound } from 'next/navigation';
import Footer from '@/widgets/footer/ui';
import Navbar from '@/widgets/navbar/ui';
import { ReactNode } from 'react';
import { setRequestLocale } from 'next-intl/server';
import QueryProvider from '@/shared/config/react-query/QueryProvider';
import { Toaster } from '@/shared/ui/toast';
import Script from 'next/script';
import TelegramProvider from '@/shared/config/telegram-provider';
import PullRefresh from '@/widgets/pull-refresh';
import Assistant from '@/features/assistant/ui';

import { Kenao, Radiant, Didot, Granjon, Rosan } from '@/shared/fonts';
import type { Metadata } from 'next';
import { SITE_URL, seoText } from '@/shared/config/seo';

type Props = {
  children: ReactNode;
  params: Promise<{ locale: Locale }>;
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

// Öz sarlavhasi yöq sahifalar uçun umumiy qiymatlar
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const home = seoText(locale, 'home');
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: home.title, template: '%s — AKBW' },
    description: home.description,
    applicationName: 'AKBW',
  };
}

export default async function RootLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  return (
    <html
      lang={locale}
      suppressHydrationWarning
      className={`${Kenao.variable} ${Radiant.variable} ${Didot.variable} ${Granjon.variable} ${inter.variable} ${Rosan.variable}`}
    >
      <body className="antialiased">
        {/* Telegram Mini App: bot ichida ochilganda ishlaydi, oddiy brauzerda jim turadi */}
        <Script
          src="https://telegram.org/js/telegram-web-app.js"
          strategy="beforeInteractive"
        />
        <NextIntlClientProvider locale={locale}>
          {/* Tungi / Kunduzgi / Avto — ilova bilan bir xil (Profil → Ko'rinish) */}
          <ThemeProvider
            attribute="data-theme"
            defaultTheme="system"
            enableSystem
            themes={['dark', 'light']}
            disableTransitionOnChange
          >
            <QueryProvider>
              <Navbar />
              <PullRefresh />
              {children}
              <Footer />
              <Toaster />
              <TelegramProvider />
              <Assistant />
            </QueryProvider>
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
