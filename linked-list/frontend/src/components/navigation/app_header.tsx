'use client';

import { Logo } from '@/components/common/logo';
import Link from 'next/link';
import { Icon } from '@/components/common/icon';
import { APP_NAME } from '@/config/env';
import { ProfileMenu } from './profile_menu';
import { ThemeToggle } from './theme_toggle';

export function AppHeader() {
  return (
    <header className="app_header">
      <div className="app_header_inner">
        <Link href="/" className="brand" aria-label={`${APP_NAME} home`}>
          <Logo className="brand_icon" />
          <span className="brand_name">{APP_NAME}</span>
        </Link>
        <div className="app_header_side">
          <ThemeToggle />
          <ProfileMenu />
        </div>
      </div>
    </header>
  );
}
