'use client';

import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { Row } from './row';
import { createPortal } from 'react-dom';
import { format_text } from '@/shared/utils/format_text';
import { IconButton } from './icon_button';
import { pop_modal, push_modal } from './modal_stack';

type Props = {
  open: boolean;
  title: string;
  on_close: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  dismissible?: boolean;
};

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

export function Modal({ open, title, on_close, children, footer, size = 'md', dismissible = true }: Props) {
  const title_id = useId();
  const dialog = useRef<HTMLDivElement>(null);
  const close_ref = useRef(on_close);
  close_ref.current = on_close;

  useEffect(() => {
    if (!open) return;
    const trigger = document.activeElement as HTMLElement | null;
    push_modal();
    const frame = requestAnimationFrame(() => {
      const target = dialog.current?.querySelector<HTMLElement>('[data-autofocus], input:not(:disabled), select:not(:disabled), textarea:not(:disabled)');
      (target ?? dialog.current)?.focus();
    });
    return () => {
      cancelAnimationFrame(frame);
      pop_modal();
      trigger?.focus?.();
    };
  }, [open]);

  if (!open || typeof document === 'undefined') return null;

  const on_key_down = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      if (event.defaultPrevented) return;
      event.stopPropagation();
      close_ref.current();
      return;
    }
    if (event.key !== 'Tab' || !dialog.current) return;
    const items = Array.from(dialog.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((item) => item.offsetParent !== null);
    if (!items.length) {
      event.preventDefault();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === dialog.current)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return createPortal(
    <div className="modal_backdrop" onMouseDown={(event) => { if (dismissible && event.target === event.currentTarget) on_close(); }}>
      <div ref={dialog} className={`modal modal_${size}`} role="dialog" aria-modal="true" aria-labelledby={title_id} tabIndex={-1} onKeyDown={on_key_down}>
        <div className="modal_head">
          <h2 id={title_id}>{format_text(title)}</h2>
          <IconButton icon="x" label="Close" onClick={on_close} />
        </div>
        <div className="modal_body">{children}</div>
        {footer ? <Row justify="between" className="modal_footer">{footer}</Row> : null}
      </div>
    </div>,
    document.body,
  );
}
