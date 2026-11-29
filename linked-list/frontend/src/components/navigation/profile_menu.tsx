'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Avatar } from '@/components/common/avatar';
import { Icon, type IconName } from '@/components/common/icon';
import { use_auth } from '@/state/auth_context';
import { format_text } from '@/shared/utils/format_text';
import type { Role } from '@/types/api';

type Item = { href: string; label: string; icon: IconName; roles?: Role[] };

const ITEMS: Item[] = [
  { href: '/', label: 'Home', icon: 'dashboard' },
  { href: '/profile', label: 'Profile', icon: 'user' },
  { href: '/applications', label: 'My Applications', icon: 'clipboard', roles: ['player'] },
  { href: '/users', label: 'Users', icon: 'shield', roles: ['admin'] },
  { href: '/audit', label: 'Audit Log', icon: 'list', roles: ['admin'] },
];

export function ProfileMenu() {
  const { user, logout } = use_auth();
  const router = useRouter();
  const [open, set_open] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu_id = useId();

  const items = () => Array.from(wrapper.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);

  useEffect(() => {
    if (!open) return;
    items()[0]?.focus();
    const on_pointer = (event: MouseEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) set_open(false);
    };
    document.addEventListener('mousedown', on_pointer);
    return () => document.removeEventListener('mousedown', on_pointer);
  }, [open]);

  if (!user) return null;

  const close = (return_focus: boolean) => {
    set_open(false);
    if (return_focus) trigger.current?.focus();
  };

  const on_key_down = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!open) return;
    const list = items();
    const index = list.indexOf(document.activeElement as HTMLElement);
    if (event.key === 'Escape') {
      event.preventDefault();
      close(true);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      list[(index + 1) % list.length]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      list[(index - 1 + list.length) % list.length]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      list[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      list[list.length - 1]?.focus();
    } else if (event.key === 'Tab') {
      set_open(false);
    }
  };

  const sign_out = async () => {
    close(false);
    await logout();
    router.replace('/login');
  };

  return (
    <div className="profile_menu" ref={wrapper} onKeyDown={on_key_down}>
      <button ref={trigger} type="button" className="profile_trigger" aria-haspopup="menu" aria-expanded={open} aria-controls={menu_id} aria-label={`Account menu for ${user.display_name}`} onClick={() => set_open((value) => !value)}>
        <Avatar name={user.display_name} size="sm" />
        <span className="profile_name">{user.display_name}</span>
        <Icon name="chevron_down" className="profile_chevron" />
      </button>
      {open ? (
        <div id={menu_id} className="menu" role="menu" aria-label="Account">
          {ITEMS.filter((item) => !item.roles || item.roles.includes(user.role)).map((item) => (
            <Link key={item.href} href={item.href} role="menuitem" tabIndex={-1} className="menu_item" onClick={() => close(false)}>
              <Icon name={item.icon} />
              {format_text(item.label)}
            </Link>
          ))}
          <button type="button" role="menuitem" tabIndex={-1} className="menu_item menu_item_danger" onClick={sign_out}>
            <Icon name="log_out" />
            Log Out
          </button>
        </div>
      ) : null}
    </div>
  );
}
