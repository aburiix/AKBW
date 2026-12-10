import {
  Fingerprint,
  Store,
  Briefcase,
  UserRound,
  LayoutDashboard,
  Package,
  ShoppingBag,
  Users,
  BarChart3,
  CreditCard,
  ShieldCheck,
  Layers,
  Headphones,
  HelpCircle,
  Bell,
  CloudSun,
  Building2,
  Ticket,
  Truck,
  Sparkles,
  UserCog,
  Banknote,
  type LucideIcon,
} from 'lucide-react';

export type NavItem = {
  name: string;
  icon: LucideIcon;
  href: string;
  badge?: 'orders' | 'support';
  keywords?: string;
};

export type NavGroup = { title: string; items: NavItem[] };

export const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Umumiy',
    items: [
      {
        name: 'Dashboard',
        icon: LayoutDashboard,
        href: '/dashboard',
        keywords: 'asosiy bosh sahifa',
      },
      {
        name: 'Statistika',
        icon: BarChart3,
        href: '/statistics',
        keywords: 'hisobot grafik',
      },
    ],
  },
  {
    title: 'Savdo',
    items: [
      {
        name: 'Buyurtmalar',
        icon: ShoppingBag,
        href: '/orders',
        badge: 'orders',
        keywords: 'order zakaz',
      },
      {
        name: "To'lovlar",
        icon: CreditCard,
        href: '/payments',
        keywords: 'payme click tranzaksiya',
      },
      {
        name: 'Yuklar',
        icon: Truck,
        href: '/shipments',
        keywords: 'yetkazish bts shipment',
      },
      {
        name: 'Kuponlar',
        icon: Ticket,
        href: '/coupons',
        keywords: 'chegirma promo',
      },
    ],
  },
  {
    title: 'Katalog',
    items: [
      {
        name: 'Mahsulotlar',
        icon: Package,
        href: '/products',
        keywords: 'tovar product',
      },
      {
        name: 'Kategoriyalar',
        icon: Layers,
        href: '/categories',
        keywords: 'category',
      },
      {
        name: 'Fasllar',
        icon: CloudSun,
        href: '/styles',
        keywords: 'style mavsum',
      },
    ],
  },
  {
    title: 'Sotuvçilar',
    items: [
      {
        name: 'Barça sotuvçilar',
        icon: Store,
        href: '/factory',
        keywords: 'factory zavod brend hamkor excel ariza sheets',
      },
      {
        name: 'MChJ',
        icon: Building2,
        href: '/factory/mchj',
        keywords: 'mchj ooo yuridik firma brend',
      },
      {
        name: 'YaTT',
        icon: Briefcase,
        href: '/factory/yatt',
        keywords: 'yatt ip yakka tadbirkor',
      },
      {
        name: 'ÖÖBQ',
        icon: UserRound,
        href: '/factory/oobq',
        keywords: 'oobq ozini ozi band jismoniy shaxs pasport',
      },
      {
        name: 'Brendlarga tölov',
        icon: Banknote,
        href: '/payouts',
        keywords: 'qarz balans hamkor payout tolov',
      },
      {
        name: 'Ishchilar',
        icon: UserCog,
        href: '/workers',
        keywords: 'xodim worker',
      },
    ],
  },
  {
    title: 'Mijozlar',
    items: [
      {
        name: 'Mijozlar',
        icon: Users,
        href: '/users',
        keywords: 'user klient',
      },
      {
        name: 'Yordam',
        icon: Headphones,
        href: '/support',
        badge: 'support',
        keywords: 'chat murojaat support',
      },
      {
        name: 'AI suhbatlar',
        icon: Sparkles,
        href: '/ai-chats',
        keywords: 'assistant ai',
      },
      {
        name: "Mahsulot so'rovi",
        icon: HelpCircle,
        href: '/product-support',
        keywords: 'savol ask',
      },
      {
        name: 'Bildirishnomalar',
        icon: Bell,
        href: '/notifications',
        keywords: 'push xabar notification',
      },
    ],
  },
  {
    title: 'Tizim',
    items: [
      {
        name: 'Rollar',
        icon: ShieldCheck,
        href: '/users-roles',
        keywords: 'admin ruxsat role',
      },
      {
        name: 'Touch ID (ega)',
        icon: Fingerprint,
        href: '/settings',
        keywords: 'ega owner touch id face id passkey sozlamalar',
      },
    ],
  },
];

export const NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

/** Mobil pastki panel */
export const BOTTOM_NAV = ['/dashboard', '/orders', '/products', '/users'];

/** Eng aniq mos bölim (/factory/mchj → MChJ, /factory emas) */
export const findNavItem = (path: string) =>
  NAV_ITEMS.filter(
    (i) => path === i.href || path.startsWith(i.href + '/'),
  ).sort((a, b) => b.href.length - a.href.length)[0];
