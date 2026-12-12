import { notFound } from 'next/navigation';
import Factories, { type SellerSection } from '@/features/factory/ui';

const SECTIONS: SellerSection[] = ['mchj', 'yatt', 'oobq', 'boshqa'];

export default async function page({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  if (!SECTIONS.includes(section as SellerSection)) notFound();
  return <Factories section={section as SellerSection} />;
}
