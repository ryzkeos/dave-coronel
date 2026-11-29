'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@/components/common/icon';
import { IconButton } from '@/components/common/icon_button';
import { format_text } from '@/shared/utils/format_text';

type ToastTone = 'success' | 'error' | 'info';
type ToastItem = { id: number; tone: ToastTone; message: string };
type ToastApi = { success: (message: string) => void; error: (message: string) => void; info: (message: string) => void };

const ToastContext = createContext<ToastApi | null>(null);

export const use_toast = () => {
  const value = useContext(ToastContext);
  if (!value) throw new Error('use_toast needs ToastProvider');
  return value;
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, set_items] = useState<ToastItem[]>([]);
  const [mounted, set_mounted] = useState(false);
  const counter = useRef(0);

  useEffect(() => set_mounted(true), []);

  const dismiss = useCallback((id: number) => set_items((previous) => previous.filter((item) => item.id !== id)), []);

  const push = useCallback((tone: ToastTone, message: string) => {
    counter.current += 1;
    const id = counter.current;
    set_items((previous) => [...previous.slice(-3), { id, tone, message }]);
    setTimeout(() => dismiss(id), tone === 'error' ? 6500 : 4000);
  }, [dismiss]);

  const api = useMemo<ToastApi>(() => ({ success: (message) => push('success', message), error: (message) => push('error', message), info: (message) => push('info', message) }), [push]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      {mounted
        ? createPortal(
            <div className="toast_region">
              {items.map((item) => (
                <div key={item.id} className={`toast toast_${item.tone}`} role={item.tone === 'error' ? 'alert' : 'status'}>
                  <Icon name={item.tone === 'success' ? 'check' : item.tone === 'error' ? 'alert' : 'info'} />
                  <span className="toast_text">{format_text(item.message)}</span>
                  <IconButton icon="x" label="Dismiss" onClick={() => dismiss(item.id)} />
                </div>
              ))}
            </div>,
            document.body,
          )
        : null}
    </ToastContext.Provider>
  );
}
