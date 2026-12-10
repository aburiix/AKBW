import SellerProfile from '@/features/factory/ui/SellerProfile';

export default async function page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <SellerProfile id={Number(id)} />;
}
