'use client';

import type { ReactNode } from 'react';
import { Button } from '@/components/common/button';
import { EmptyState } from '@/components/common/empty_state';
import { use_auth } from '@/state/auth_context';
import type { Role } from '@/types/api';

export function RoleGate({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user } = use_auth();
  if (!user) return null;
  if (!roles.includes(user.role)) {
    return <EmptyState icon="shield" title="No Access" body="Your role cannot open this page." action={<Button variant="primary" href="/">Go Home</Button>} />;
  }
  return <>{children}</>;
}
