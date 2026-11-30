'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';

type Props = {
  open: boolean;
  trigger: RefObject<HTMLElement | null>;
  on_close: () => void;
  label: string;
  children: ReactNode;
  width?: string;
};

const GAP = 4;
const EDGE = 8;

export function Popover({ open, trigger, on_close, label, children, width }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const close_ref = useRef(on_close);
  close_ref.current = on_close;
  const [place, set_place] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    if (!open) return;
    const measure = () => {
      const anchor = trigger.current;
      const box = panel.current;
      if (!anchor || !box) return;
      const rect = anchor.getBoundingClientRect();
      const height = box.offsetHeight;
      const wide = box.offsetWidth;
      const below = window.innerHeight - rect.bottom - EDGE;
      const above = rect.top - EDGE;
      const top = height > below && above > below ? Math.max(EDGE, rect.top - height - GAP) : rect.bottom + GAP;
      const left = Math.min(Math.max(EDGE, rect.left), Math.max(EDGE, window.innerWidth - wide - EDGE));
      set_place({ top, left });
    };
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [open, trigger, children]);

  useEffect(() => {
    if (!open) {
      set_place(null);
      return;
    }
    const origin = trigger.current;
    const frame = requestAnimationFrame(() => {
      const target = panel.current?.querySelector<HTMLElement>('[data-autofocus]');
      (target ?? panel.current)?.focus();
    });
    const outside = (event: MouseEvent | TouchEvent) => {
      const node = event.target as Node;
      if (panel.current?.contains(node) || origin?.contains(node)) return;
      close_ref.current();
    };
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      close_ref.current();
    };
    document.addEventListener('mousedown', outside);
    document.addEventListener('touchstart', outside);
    document.addEventListener('keydown', escape, true);
    return () => {
      document.removeEventListener('keydown', escape, true);
      cancelAnimationFrame(frame);
      document.removeEventListener('mousedown', outside);
      document.removeEventListener('touchstart', outside);
      origin?.focus?.();
    };
  }, [open, trigger]);

  if (!open || typeof document === 'undefined') return null;

  const on_key_down = (event: KeyboardEvent<HTMLDivElement>) => {
    event.stopPropagation();
    if (event.key === 'Escape') {
      event.preventDefault();
      on_close();
    }
  };

  const style = { '--pop_top': `${place?.top ?? 0}px`, '--pop_left': `${place?.left ?? 0}px`, '--pop_width': width } as CSSProperties;

  return createPortal(
    <div className="popover_layer">
      <div className="popover_backdrop" aria-hidden="true" />
      <div ref={panel} className="popover" role="dialog" aria-label={label} tabIndex={-1} data-ready={place !== null} style={style} onKeyDown={on_key_down} onMouseDown={(event) => event.stopPropagation()}>
        {children}
      </div>
    </div>,
    document.body,
  );
}
