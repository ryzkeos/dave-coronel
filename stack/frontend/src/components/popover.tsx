import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';

interface PopoverProps {
  trigger_ref: RefObject<HTMLElement | null>;
  label: string;
  on_close: () => void;
  children: ReactNode;
}

const gap = 4;
const edge = 8;

export function Popover({ trigger_ref, label, on_close, children }: PopoverProps) {
  const panel_ref = useRef<HTMLDivElement>(null);
  const [position, set_position] = useState<{ top: number; left: number; min_width: number } | null>(null);

  useLayoutEffect(() => {
    const place = () => {
      const trigger = trigger_ref.current;
      const panel = panel_ref.current;
      if (!trigger || !panel) return;
      if (window.matchMedia('(max-width: 40rem)').matches) {
        set_position(null);
        return;
      }
      const rect = trigger.getBoundingClientRect();
      const height = panel.offsetHeight;
      const width = panel.offsetWidth;
      const space_below = window.innerHeight - rect.bottom - gap - edge;
      const space_above = rect.top - gap - edge;
      const opens_above = height > space_below && space_above > space_below;
      const top = opens_above ? Math.max(edge, rect.top - gap - height) : rect.bottom + gap;
      const left = Math.min(Math.max(edge, rect.left), Math.max(edge, window.innerWidth - width - edge));
      set_position({ top, left, min_width: rect.width });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [trigger_ref]);

  useEffect(() => {
    const trigger = trigger_ref.current;
    const handle_pointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (panel_ref.current?.contains(target) || trigger?.contains(target)) return;
      on_close();
    };
    const handle_key = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      on_close();
    };
    document.addEventListener('pointerdown', handle_pointer, true);
    document.addEventListener('keydown', handle_key, true);
    const first = panel_ref.current?.querySelector<HTMLElement>('[data-autofocus]');
    first?.focus();
    return () => {
      document.removeEventListener('pointerdown', handle_pointer, true);
      document.removeEventListener('keydown', handle_key, true);
      trigger?.focus();
    };
  }, [trigger_ref, on_close]);

  const stop_escape = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') event.preventDefault();
  };

  const is_sheet = position === null;
  return createPortal(
    <div className={is_sheet ? 'popover_layer popover_layer_sheet' : 'popover_layer'}>
      <div
        ref={panel_ref}
        className={is_sheet ? 'popover popover_sheet' : 'popover'}
        role="dialog"
        aria-label={label}
        style={position ? { top: position.top, left: position.left, minWidth: position.min_width } : undefined}
        onKeyDown={stop_escape}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
