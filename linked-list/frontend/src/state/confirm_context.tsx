'use client';

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/common/button';
import { Modal } from '@/components/common/modal';
import { format_text } from '@/shared/utils/format_text';

type ConfirmOptions = { title: string; message: string; confirm_label: string; tone?: 'danger' | 'primary' };
type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

export const use_confirm = () => {
  const value = useContext(ConfirmContext);
  if (!value) throw new Error('use_confirm needs ConfirmProvider');
  return value;
};

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [options, set_options] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((value: boolean) => void) | null>(null);

  const confirm = useCallback<ConfirmFn>((next) => {
    set_options(next);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const finish = (value: boolean) => {
    resolver.current?.(value);
    resolver.current = null;
    set_options(null);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        open={options !== null}
        title={options?.title ?? ''}
        on_close={() => finish(false)}
        size="sm"
        footer={
          <>
            <Button onClick={() => finish(false)}>Cancel</Button>
            <Button variant={options?.tone === 'danger' ? 'danger' : 'primary'} onClick={() => finish(true)} data-autofocus>{options?.confirm_label ?? 'Confirm'}</Button>
          </>
        }
      >
        <p>{format_text(options?.message ?? '')}</p>
      </Modal>
    </ConfirmContext.Provider>
  );
}
