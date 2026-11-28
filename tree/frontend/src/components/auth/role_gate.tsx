"use client";

import type { ReactNode } from "react";
import { EmptyState } from "@/components/common/empty_state";
import { use_auth } from "@/state/auth_context";
import type { Role } from "@/types";

export function RoleGate({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user } = use_auth();
  if (!user || !roles.includes(user.role)) {
    return <EmptyState icon="lock" title="Access Restricted" body="You do not have permission to view this page." />;
  }
  return <>{children}</>;
}
