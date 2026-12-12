import {
  MessagesSquare,
  Fingerprint,
  Store,
  Briefcase,
  UserRound,
  LayoutDashboard,
  Package,
  ShoppingBag,
  Users,
  CreditCard,
  ShieldCheck,
  Layers,
  Bell,
  CloudSun,
  Building2,
  Ticket,
  Truck,
  Gauge,
  Calculator,
  Info,
  type LucideIcon,
} from 'lucide-react';
import { canOpen, type MeLike } from '@/shared/lib/access';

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
    // Butun tizim böyiça: statistika, hamma mahsulot, mijoz va sotuvçilar
    title: 'Umumiy',
    items: [
      {
        name: 'Statistika',
        icon: LayoutDashboard,
        href: '/dashboard',
        keywords: 'asosiy bosh sahifa dashboard statistika hisobot grafik',
      },
      {
        name: 'Mahsulotlar',
        icon: Package,
        href: '/products',
        keywords: 'tovar product barça hamma brend',
      },
      {
        name: 'Barça buyurtmalar',
        icon: ShoppingBag,
        href: '/orders',
        badge: 'orders',
        keywords: 'order zakaz',
      },
      {
        name: 'Mijozlar',
        icon: Users,
        href: '/users',
        keywords: 'user klient',
      },
      {
        name: 'Sotuvçilar',
        icon: Store,
        href: '/factory',
        keywords: 'factory zavod brend hamkor excel ariza sheets',
      },
    ],
  },
  {
    // AKBW'ning özi (Xitoydan) olib keladigan mahsulotlar: import, narx, yuklar, buyurtmalar
    title: 'AKBW Mahsulotlari',
    items: [
      {
        name: 'Import va narx',
        icon: Calculator,
        href: '/import-settings',
        keywords:
          'import kurs yuan dollar kargo ustama yaxlitlash ai 1688 sozlama',
      },
      {
        name: 'Yuklar',
        icon: Truck,
        href: '/shipments',
        keywords: 'yetkazish bts shipment',
      },
      {
        name: 'Mahsulotlar',
        icon: Package,
        href: '/akbw-products',
        keywords: 'akbw özimiz import 1688 tovar',
      },
      {
        name: 'Buyurtmalar',
        icon: ShoppingBag,
        href: '/akbw-orders',
        keywords: 'akbw order zakaz',
      },
    ],
  },
  {
    title: 'Moliya',
    items: [
      {
        name: "To'lovlar",
        icon: CreditCard,
        href: '/payments',
        keywords:
          'payme click tranzaksiya sotuvçilarga tölov qarz payout brend tuşum',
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
    title: 'Sotuvçilar',
    items: [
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
    ],
  },
  {
    title: 'Mijozlar bilan ishlash',
    items: [
      {
        name: 'Chatlar',
        icon: MessagesSquare,
        href: '/chats',
        badge: 'support',
        keywords:
          'chat yordam murojaat support ai suhbat operator mahsulot sorovi savol',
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
    // Saytning özini sozlaydigan bölimlar: katalog tuzilmasi, narx qoidalari, kirish
    title: 'Tizim',
    items: [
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
      {
        name: 'Narx toifalari',
        icon: Gauge,
        href: '/price-tiers',
        keywords: 'arzon orta premium narx chegara toifa tier',
      },
      {
        name: 'AKBW haqida',
        icon: Info,
        href: '/about-akbw',
        keywords: 'akbw haqida bosh sahifa banner sarlavha matn tanishtiruv',
      },
      {
        name: 'Touch ID (ega)',
        icon: Fingerprint,
        href: '/settings',
        keywords: 'ega owner touch id face id passkey sozlamalar',
      },
      {
        name: 'Xodimlar',
        icon: ShieldCheck,
        href: '/staff',
        keywords: 'xodim direktor menejer ishchi admin ruxsat rol login parol',
      },
    ],
  },
];

export const NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

/** Mobil pastki panel */
export const BOTTOM_NAV = ['/dashboard', '/orders', '/products', '/users'];

/** Faqat shu xodimga ruxsat berilgan menyu (ega/Direktor — hammasi) */
export const visibleGroups = (me: MeLike | null | undefined): NavGroup[] =>
  NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((i) => canOpen(me, i.href)),
  })).filter((g) => g.items.length > 0);

/** Eng aniq mos bölim (/factory/mchj → MChJ, /factory emas) */
export const findNavItem = (path: string) =>
  NAV_ITEMS.filter(
    (i) => path === i.href || path.startsWith(i.href + '/'),
  ).sort((a, b) => b.href.length - a.href.length)[0];
