import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { api } from './api';
import type { Product } from './types';

export type CartItem = {
  key: string;
  productId: number;
  name: string;
  image?: string;
  price: number;
  discount: number;
  size?: string;
  color?: string;
  sizeId?: number | null;
  colorId?: number | null;
  quantity: number;
  /** «Oilam»: kim uchun (ism) */
  forName?: string;
};

type CartState = {
  items: CartItem[];
  add: (p: Product, size?: string, color?: string, forName?: string) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  /** Pastga tortib yangilaş: nom, rasm, narx va çegirmani serverdan qayta oladi (olinmaganlari özgarmaydi) */
  refresh: () => Promise<void>;
};

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      add: (p, size, color, forName) => {
        const key = `${p.id}|${size ?? ''}|${color ?? ''}`;
        const items = get().items;
        const found = items.find((i) => i.key === key);
        if (found) {
          set({ items: items.map((i) => (i.key === key ? { ...i, quantity: i.quantity + 1 } : i)) });
        } else {
          set({
            items: [
              ...items,
              {
                key,
                productId: p.id,
                name: p.name,
                image: p.product_images?.[0],
                price: p.price,
                discount: p.discount ?? 0,
                size,
                color,
                sizeId: p.sizes?.find((x) => x.name === size)?.id ?? null,
                colorId: p.colors?.find((x) => x.name === color)?.id ?? null,
                quantity: 1,
                forName,
              },
            ],
          });
        }
      },
      setQty: (key, qty) =>
        set({ items: get().items.map((i) => (i.key === key ? { ...i, quantity: Math.max(1, Math.min(99, qty)) } : i)) }),
      remove: (key) => set({ items: get().items.filter((i) => i.key !== key) }),
      clear: () => set({ items: [] }),
      refresh: async () => {
        const ids = [...new Set(get().items.map((i) => i.productId))];
        const fresh = new Map<number, Product>();
        await Promise.all(ids.map((id) => api.product(id).then((p) => fresh.set(id, p)).catch(() => {})));
        set({
          items: get().items.map((i) => {
            const p = fresh.get(i.productId);
            return p ? { ...i, name: p.name, image: p.product_images?.[0] ?? i.image, price: p.price, discount: p.discount ?? 0 } : i;
          }),
        });
      },
    }),
    { name: 'akbw.cart', storage: createJSONStorage(() => AsyncStorage) },
  ),
);

export const cartCount = (items: CartItem[]) => items.reduce((n, i) => n + i.quantity, 0);
