import { redirect } from 'next/navigation';

// «Sotuvçilarga tölov» endi Moliya → To'lovlar ichida (2-bölim)
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  redirect(`/${locale}/payments?tab=payouts`);
}
