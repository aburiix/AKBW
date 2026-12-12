import { redirect } from 'next/navigation';

// Eski «Rollar» sahifasi «Xodimlar» bilan almashtirildi
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  redirect(`/${locale}/staff`);
}
