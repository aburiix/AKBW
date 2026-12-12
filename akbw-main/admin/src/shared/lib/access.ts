/**
 * Admin panel xodim darajalari (server: server/src/utils/staffAccess.ts bilan bir xil).
 * Ega va Direktor — hamma bölim; Menejer/Ishchi — faqat berilgan "bölim.view" / "bölim.edit".
 * Bu yerda faqat menyu va sahifani yashiriş; haqiqiy tekshiruv serverda.
 */
export type Level = 'DIRECTOR' | 'MANAGER' | 'WORKER';
export type Action = 'view' | 'edit';

export const LEVEL_LABEL: Record<Level, string> = {
  DIRECTOR: 'Direktor',
  MANAGER: 'Menejer',
  WORKER: 'Ishchi',
};

export interface MeLike {
  is_owner?: boolean;
  level?: Level | null;
  permissions?: string[] | null;
}

export const isDirector = (me?: MeLike | null) =>
  Boolean(me?.is_owner) || me?.level === 'DIRECTOR';

/** Xodimlar bölimi: Direktor/ega yoki "staff.edit" berilgan Menejer */
export const canManageStaff = (me?: MeLike | null) =>
  isDirector(me) ||
  (me?.level === 'MANAGER' && (me.permissions ?? []).includes('staff.edit'));

export function can(
  me: MeLike | null | undefined,
  section: string,
  action: Action = 'view',
) {
  if (!me) return false;
  if (isDirector(me)) return true;
  const p = me.permissions ?? [];
  return (
    p.includes(`${section}.edit`) ||
    (action === 'view' && p.includes(`${section}.view`))
  );
}

/** Sahifa yöli → bölim (menyuda yöq sahifalar ham) */
const PATH_SECTIONS: [string, string][] = [
  ['/dashboard', 'dashboard'],
  ['/statistics', 'statistics'],
  ['/orders', 'orders'],
  ['/akbw-orders', 'orders'],
  ['/akbw-products', 'products'],
  ['/payments', 'payments'],
  ['/shipments', 'shipments'],
  ['/coupons', 'coupons'],
  ['/products', 'products'],
  ['/categories', 'products'],
  ['/styles', 'products'],
  ['/inventory', 'products'],
  ['/price-tiers', 'products'],
  ['/import-settings', 'products'],
  ['/content-managment', 'products'],
  ['/factory', 'factories'],
  ['/payouts', 'payouts'],
  ['/workers', 'workers'],
  ['/users', 'users'],
  ['/chats', 'support'],
  ['/support', 'support'],
  ['/product-support', 'support'],
  ['/ai-chats', 'support'],
  ['/notifications', 'notifications'],
  ['/about-akbw', 'content'],
];

export type PageRule = { section: string } | { only: 'staff' | 'owner' } | null;

export function pageRule(path: string): PageRule {
  if (
    path === '/staff' ||
    path.startsWith('/staff/') ||
    path.startsWith('/users-roles')
  )
    return { only: 'staff' }; // Direktor/ega yoki «staff.edit» berilgan Menejer
  if (path === '/settings') return { only: 'owner' };
  const hit = PATH_SECTIONS.find(
    ([p]) => path === p || path.startsWith(p + '/'),
  );
  return hit ? { section: hit[1] } : null;
}

export function canOpen(me: MeLike | null | undefined, path: string) {
  // To'lovlar sahifasi ikki bölimli: tuşum (payments) yoki sotuvçilarga tölov (payouts) — biri bölsa yetadi
  if (path === '/payments' || path.startsWith('/payments/'))
    return can(me, 'payments', 'view') || can(me, 'payouts', 'view');
  const rule = pageRule(path);
  if (!rule) return true;
  if ('only' in rule)
    return rule.only === 'owner' ? Boolean(me?.is_owner) : canManageStaff(me);
  return can(me, rule.section, 'view');
}
