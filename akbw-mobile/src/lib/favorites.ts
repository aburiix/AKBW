import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { api } from './api';
import type { Product } from './types';

type FavState = {
  items: Product[];
  toggle: (p: Product) => void;
  has: (id: number) => boolean;
  /** Pastga tortib yangilaş: mahsulotlarni serverdan qayta oladi (narx, rasm…) */
  refresh: () => Promise<void>;
};

export const useFavorites = create<FavState>()(
  persist(
    (set, get) => ({
      items: [],
      toggle: (p) => {
        const items = get().items;
        set({ items: items.some((i) => i.id === p.id) ? items.filter((i) => i.id !== p.id) : [p, ...items] });
      },
      has: (id) => get().items.some((i) => i.id === id),
      refresh: async () => {
        const fresh = new Map<number, Product>();
        await Promise.all(get().items.map((p) => api.product(p.id).then((x) => fresh.set(p.id, x)).catch(() => {})));
        set({ items: get().items.map((p) => fresh.get(p.id) ?? p) });
      },
    }),
    { name: 'akbw.favorites', storage: createJSONStorage(() => AsyncStorage) },
  ),
);
