import type { Role } from '@/types/api';

export const ROLE_LABELS: Record<Role, string> = { admin: 'Admin', coach: 'Coach', player: 'Player', viewer: 'Viewer' };

export const is_staff = (role: Role | undefined) => role === 'admin' || role === 'coach';

export type NavItem = { href: string; label: string; roles: Role[] };

export const NAV_ITEMS: NavItem[] = [
  { href: '/', label: 'Dashboard', roles: ['admin', 'coach', 'player', 'viewer'] },
  { href: '/teams', label: 'Teams', roles: ['admin', 'coach', 'player', 'viewer'] },
  { href: '/players', label: 'Players', roles: ['admin', 'coach'] },
  { href: '/applications', label: 'Applications', roles: ['admin', 'coach', 'player'] },
  { href: '/events', label: 'Events', roles: ['admin', 'coach', 'player', 'viewer'] },
  { href: '/sports', label: 'Sports', roles: ['admin'] },
  { href: '/users', label: 'Users', roles: ['admin'] },
  { href: '/audit', label: 'Audit Log', roles: ['admin'] },
];
