'use client';

import { IProduct } from '@/shared/config/api/product/product.model';
import Product from '../product';

/** Telefonda — gorizontal qator (ilovadagidek), kompyuterda — 4 ustunli setka */
export function ProductRow({
  items,
  loading,
}: {
  items: IProduct[];
  loading: boolean;
}) {
  const cell =
    'shrink-0 w-[44%] max-w-[190px] md:w-auto md:max-w-none snap-start';
  return (
    <div className="flex md:grid md:grid-cols-4 gap-2.5 md:gap-x-3.5 md:gap-y-7 overflow-x-auto md:overflow-visible no-scrollbar snap-x -mx-4 px-4 md:mx-0 md:px-0">
      {loading
        ? [1, 2, 3, 4].map((i) => (
            <div key={i} className={cell}>
              <div className="w-full aspect-[3/4] rounded-2xl bg-surface-2 animate-pulse" />
            </div>
          ))
        : items.map((product) => (
            <div key={product.id} className={cell}>
              <Product product={product} />
            </div>
          ))}
    </div>
  );
}
