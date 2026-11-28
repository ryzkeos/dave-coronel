'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, on_unauthorized } from '@/services/api';
import type { AuthUser } from '@/types/api';

type AuthApi = {
  user: AuthUser | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (payload: Record<string, unknown>) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthApi | null>(null);

export const use_auth = () => {
  const value = useContext(AuthContext);
  if (!value) throw new Error('use_auth needs AuthProvider');
  return value;
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, set_user] = useState<AuthUser | null>(null);
  const [ready, set_ready] = useState(false);

  const refresh = useCallback(async () => {
    try {
      set_user(await api.get<AuthUser>('/auth/me'));
    } catch {
      set_user(null);
    } finally {
      set_ready(true);
    }
  }, []);

  useEffect(() => {
    refresh();
    on_unauthorized(() => set_user(null));
    return () => on_unauthorized(null);
  }, [refresh]);

  const value = useMemo<AuthApi>(
    () => ({
      user,
      ready,
      refresh,
      login: async (email, password) => {
        const next = await api.post<AuthUser>('/auth/login', { email, password });
        set_user(next);
        return next;
      },
      register: async (payload) => {
        const next = await api.post<AuthUser>('/auth/register', payload);
        set_user(next);
        return next;
      },
      logout: async () => {
        try {
          await api.post('/auth/logout');
        } finally {
          set_user(null);
        }
      },
    }),
    [user, ready, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
