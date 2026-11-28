"use client";

import type { ReactNode } from "react";
import { ToastProvider } from "@/components/common/toast";
import { AuthProvider } from "@/state/auth_context";
import { ThemeProvider } from "@/state/theme_context";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>{children}</AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
