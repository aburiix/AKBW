import { notFound } from 'next/navigation';
import ProductForm from '@/features/products/ui/ProductForm';

export default async function page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const n = Number(id);
  if (!Number.isInteger(n) || n <= 0) notFound();
  return <ProductForm productId={n} />;
}
