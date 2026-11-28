import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

export interface StackLevel {
  label: string;
  to?: string;
}

interface StackValue {
  levels: StackLevel[];
  set_levels: (levels: StackLevel[]) => void;
  is_active: boolean;
}

const StackContext = createContext<StackValue>({ levels: [], set_levels: () => undefined, is_active: false });

export function StackProvider({ is_active, children }: { is_active: boolean; children: ReactNode }) {
  const [levels, set_levels] = useState<StackLevel[]>([]);
  const value = useMemo(() => ({ levels, set_levels, is_active }), [levels, is_active]);
  return <StackContext.Provider value={value}>{children}</StackContext.Provider>;
}

export function use_stack(): StackValue {
  return useContext(StackContext);
}

export function use_stack_parent(): StackLevel | undefined {
  const { levels, is_active } = use_stack();
  const parent = is_active && levels.length > 1 ? levels[levels.length - 2] : undefined;
  return parent?.to ? parent : undefined;
}
