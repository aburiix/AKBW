import OfertaPage from '@/features/legal/OfertaPage';

export const metadata = { title: 'Hamkorlik şartlari — AKBW | HAMKOR' };

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return <OfertaPage locale={locale} />;
}
