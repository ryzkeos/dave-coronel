"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { cx } from "@/shared/utils/cx";
import { format_text } from "@/shared/utils/format_text";
import { use_media_query } from "@/shared/hooks/use_media_query";
import styles from "./popover.module.css";

interface PopoverProps {
  open: boolean;
  anchor: RefObject<HTMLElement | null>;
  label: string;
  on_close: () => void;
  children: ReactNode;
}

interface Placement {
  left: number;
  top?: number;
  bottom?: number;
}

const FOCUSABLE = "button:not(:disabled), select:not(:disabled), input:not(:disabled), [tabindex]:not([tabindex='-1'])";

export function Popover({ open, anchor, label, on_close, children }: PopoverProps) {
  const panel = useRef<HTMLDivElement>(null);
  const close_ref = useRef(on_close);
  close_ref.current = on_close;
  const is_sheet = use_media_query("(max-width: 40rem)");
  const [placement, set_placement] = useState<Placement | null>(null);

  const place = useCallback(() => {
    const trigger = anchor.current;
    const element = panel.current;
    if (!trigger || !element) return;
    const rect = trigger.getBoundingClientRect();
    const gap = parseFloat(getComputedStyle(element).marginTop) || 0;
    const width = element.offsetWidth;
    const height = element.offsetHeight;
    const left = Math.min(Math.max(rect.left, gap), Math.max(gap, window.innerWidth - width - gap));
    const room_below = window.innerHeight - rect.bottom;
    const fits_below = room_below >= height + gap * 2;
    const fits_above = rect.top >= height + gap * 2;
    if (!fits_below && fits_above) set_placement({ left, bottom: window.innerHeight - rect.top });
    else set_placement({ left, top: rect.bottom });
  }, [anchor]);

  useLayoutEffect(() => {
    if (!open || is_sheet) return;
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, is_sheet, place, children]);

  useEffect(() => {
    if (!open) return;
    const trigger = anchor.current;
    const first = panel.current?.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? panel.current)?.focus({ preventScroll: true });

    function on_key(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      close_ref.current();
    }

    function on_pointer(event: MouseEvent) {
      const target = event.target as Node;
      if (panel.current?.contains(target) || trigger?.contains(target)) return;
      close_ref.current();
    }

    document.addEventListener("keydown", on_key, true);
    document.addEventListener("mousedown", on_pointer, true);
    return () => {
      document.removeEventListener("keydown", on_key, true);
      document.removeEventListener("mousedown", on_pointer, true);
      trigger?.focus();
    };
  }, [open, anchor]);

  if (!open) return null;

  const style: CSSProperties | undefined = is_sheet
    ? undefined
    : { left: placement?.left, top: placement?.top, bottom: placement?.bottom };

  return createPortal(
    <>
      {is_sheet ? <div className={styles.backdrop} aria-hidden="true" /> : null}
      <div ref={panel} className={cx(styles.panel, is_sheet && styles.sheet)} style={style} role="dialog" aria-label={format_text(label)} tabIndex={-1}>
        {children}
      </div>
    </>,
    document.body,
  );
}
