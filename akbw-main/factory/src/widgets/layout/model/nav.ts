import {
  LayoutDashboard,
  Shirt,
  ShoppingBag,
  Wallet,
  Send,
  UserRound,
  type LucideIcon,
} from 'lucide-react';

export type NavItem = {
  name: string;
  short?: string;
  icon: LucideIcon;
  href: string;
};
export type NavGroup = { title: string; items: NavItem[] };

// Admin panel bilan bir xil tuzilma: guruhlar, chapda menyu, telefonda pastki panel
export const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Savdo',
    items: [
      { name: 'Statistika', icon: LayoutDashboard, href: '/dashboard' },
      { name: 'Buyurtmalar', icon: ShoppingBag, href: '/orders' },
      { name: 'Tölovlar', icon: Wallet, href: '/payouts' },
    ],
  },
  {
    title: 'Katalog',
    items: [
      {
        name: 'Mahsulotlar',
        short: 'Mahsulot',
        icon: Shirt,
        href: '/products',
      },
    ],
  },
  {
    title: 'Hisob',
    items: [
      { name: 'Profil', icon: UserRound, href: '/profile' },
      { name: 'Xabarchi', icon: Send, href: '/profile/xabarchi' },
    ],
  },
];

export const NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

/** Telefondagi pastki panel — 5 ta bölim (yon menyu telefonda yöq; Xabarchi va Chiqiş — Profil ichida) */
export const BOTTOM_NAV = [
  '/dashboard',
  '/orders',
  '/products',
  '/payouts',
  '/profile',
];

/** /uz/products/12 → /products/12 */
export const stripLocale = (path: string) => {
  const parts = path.split('/');
  return parts.length > 2 ? '/' + parts.slice(2).join('/') : '/';
};

/** Menyu bandi faolmi: Xabarchi ochiq bo'lsa Profil emas, Xabarchi yonadi */
export const isActive = (path: string, href: string) => {
  if (href === '/profile' && path.startsWith('/profile/xabarchi')) return false;
  if (href === '/dashboard' && (path === '/' || path === '')) return true;
  return path === href || path.startsWith(href + '/');
};

/** Sarlavha uchun sahifa nomi */
export const pageTitle = (path: string) => {
  if (path.startsWith('/products/new')) return 'Yangi mahsulot';
  if (/^\/products\/\d+/.test(path)) return 'Mahsulotni tahrirlaş';
  if (path.startsWith('/workers')) return 'Xabarchi';
  return (
    NAV_ITEMS.filter((i) => isActive(path, i.href)).sort(
      (a, b) => b.href.length - a.href.length,
    )[0]?.name ?? 'Statistika'
  );
};
