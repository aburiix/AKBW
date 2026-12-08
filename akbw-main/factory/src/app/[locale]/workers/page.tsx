import { redirect } from 'next/navigation';

// «Ishchilar» o'rniga endi «Xabarchi» (HST bot) — eski havola u yerga olib boradi
export default async function page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  redirect(`/${locale}/profile/xabarchi`);
}
