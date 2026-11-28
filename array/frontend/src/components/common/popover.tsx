import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

interface PopoverProps {
  open: boolean;
  anchor: RefObject<HTMLElement | null>;
  label: string;
  on_close: (restore_focus: boolean) => void;
  on_key_down?: (event: KeyboardEvent<HTMLDivElement>) => void;
  panel_ref?: RefObject<HTMLDivElement | null>;
  class_name?: string;
  children: ReactNode;
}

const GAP = 4;
const MARGIN = 8;

export function Popover({ open, anchor, label, on_close, on_key_down, panel_ref, class_name, children }: PopoverProps) {
  const own_ref = useRef<HTMLDivElement>(null);
  const panel = panel_ref ?? own_ref;
  const [place, set_place] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    if (!open) {
      set_place(null);
      return;
    }
    const place_it = () => {
      const rect = anchor.current?.getBoundingClientRect();
      const box = panel.current;
      if (!rect || !box) return;
      const height = box.offsetHeight;
      const width = box.offsetWidth;
      const below = window.innerHeight - rect.bottom;
      const top = below >= height + MARGIN || rect.top < height + MARGIN ? rect.bottom + GAP : rect.top - height - GAP;
      const left = Math.max(MARGIN, Math.min(rect.left, window.innerWidth - width - MARGIN));
      set_place((old) => (old && old.top === top && old.left === left ? old : { top, left }));
    };
    place_it();
    window.addEventListener("resize", place_it);
    window.addEventListener("scroll", place_it, true);
    return () => {
      window.removeEventListener("resize", place_it);
      window.removeEventListener("scroll", place_it, true);
    };
  });

  useEffect(() => {
    if (!open) return;
    const away = (event: Event) => {
      const target = event.target as Node;
      if (!panel.current?.contains(target) && !anchor.current?.contains(target)) on_close(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open, anchor, panel, on_close]);

  if (!open) return null;

  const handle_key = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      on_close(true);
      return;
    }
    on_key_down?.(event);
  };

  return createPortal(
    <div
      ref={panel}
      className={`popover${class_name ? ` ${class_name}` : ""}`}
      role="dialog"
      aria-label={label}
      style={{ top: place?.top ?? 0, left: place?.left ?? 0, visibility: place ? "visible" : "hidden" }}
      onKeyDown={handle_key}
    >
      {children}
    </div>,
    document.body,
  );
}
