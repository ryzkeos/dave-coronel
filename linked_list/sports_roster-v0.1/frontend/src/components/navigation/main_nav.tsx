'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Row } from '@/components/common/row';
import { use_auth } from '@/state/auth_context';
import { NAV_ITEMS } from '@/shared/utils/role';
import { format_text } from '@/shared/utils/format_text';

export function MainNav() {
  const { user } = use_auth();
  const pathname = usePathname();
  if (!user) return null;
  const items = NAV_ITEMS.filter((item) => item.roles.includes(user.role)).map((item) =>
    item.href === '/applications' && user.role === 'player' ? { ...item, label: 'My Applications' } : item,
  );
  return (
    <nav className="main_nav" aria-label="Main">
      <Row as="ul" justify="evenly" className="main_nav_list plain_list">
        {items.map((item) => {
          const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
          return (
            <li key={item.href} className="main_nav_item">
              <Link href={item.href} className="main_nav_link" aria-current={active ? 'page' : undefined}>
                {format_text(item.label)}
              </Link>
            </li>
          );
        })}
      </Row>
    </nav>
  );
}
