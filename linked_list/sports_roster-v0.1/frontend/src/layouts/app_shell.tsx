'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { Skeleton } from '@/components/common/skeleton';
import { AppHeader } from '@/components/navigation/app_header';
import { MainNav } from '@/components/navigation/main_nav';
import { use_auth } from '@/state/auth_context';

const PUBLIC_PATHS = ['/login', '/register'];

export function AppShell({ children }: { children: ReactNode }) {
  const { user, ready } = use_auth();
  const pathname = usePathname();
  const router = useRouter();
  const is_public = PUBLIC_PATHS.includes(pathname);

  useEffect(() => {
    if (!ready) return;
    if (!user && !is_public) router.replace('/login');
    if (user && is_public) router.replace('/');
  }, [ready, user, is_public, router]);

  if (!ready || (!user && !is_public) || (user && is_public)) {
    return (
      <div id="app_root" className="shell_loading" role="status" aria-label="Loading">
        <Skeleton width="min(24rem, 80%)" height="2rem" />
        <Skeleton width="min(36rem, 90%)" height="12rem" radius="var(--radius_lg)" />
      </div>
    );
  }

  if (is_public) return <div id="app_root">{children}</div>;

  return (
    <div id="app_root" className="shell">
      <a className="skip_link" href="#main">Skip To Content</a>
      <AppHeader />
      <MainNav />
      <main id="main" className="page" tabIndex={-1}>
        {children}
      </main>
    </div>
  );
}
