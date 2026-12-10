'use client';

import { useEffect, useState } from 'react';
import { useFactoryAuthStore } from '@/features/auth/model/auth.store';
import FactoryLayout from '@/widgets/layout/ui';
import OwnerBanner from '@/features/owner/OwnerBanner';
import { usePathname, useRouter, useParams } from 'next/navigation';

export default function FactoryAuthGuard({
  children,
}: {
  children: React.ReactNode;
}) {
  const { token } = useFactoryAuthStore();
  const router = useRouter();
  const pathname = usePathname();
  const params = useParams();
  const locale = (params?.locale as string) || 'uz';
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const getPathWithoutLocale = (path: string) => {
    const parts = path.split('/');
    if (parts.length > 2) {
      return '/' + parts.slice(2).join('/');
    }
    return path;
  };

  const currentPath = getPathWithoutLocale(pathname);
  const isAuthPage = currentPath === '/login' || currentPath === '/register';
  // ochiq sahifa: kirgan ham, kirmagan ham öqiy oladi (röyxat formasidan havola)
  const isPublicPage = currentPath === '/oferta';

  useEffect(() => {
    if (!mounted) return;

    if (isPublicPage) return;
    if (!token && !isAuthPage) {
      router.push(`/${locale}/login`);
    } else if (token && isAuthPage) {
      router.push(`/${locale}/orders`);
    }
  }, [token, pathname, router, mounted, isAuthPage, isPublicPage, locale]);

  if (!mounted) return null;

  if (isPublicPage) {
    return <div className="min-h-dvh bg-bg text-ink px-4">{children}</div>;
  }

  if (isAuthPage) {
    return (
      <div className="min-h-dvh bg-bg text-ink flex items-center justify-center p-4">
        {children}
      </div>
    );
  }

  if (!token) {
    return null;
  }

  return (
    <>
      <OwnerBanner />
      <FactoryLayout>{children}</FactoryLayout>
    </>
  );
}
