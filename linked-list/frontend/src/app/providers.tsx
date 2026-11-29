'use client';

import type { ReactNode } from 'react';
import { AppShell } from '@/layouts/app_shell';
import { AuthProvider } from '@/state/auth_context';
import { ConfirmProvider } from '@/state/confirm_context';
import { ToastProvider } from '@/state/toast_context';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <ConfirmProvider>
        <AuthProvider>
          <AppShell>{children}</AppShell>
        </AuthProvider>
      </ConfirmProvider>
    </ToastProvider>
  );
}
