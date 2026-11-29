'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';

export function Marquee({ children, className = '' }: { children: string; className?: string }) {
  const outer = useRef<HTMLSpanElement>(null);
  const inner = useRef<HTMLSpanElement>(null);
  const [distance, set_distance] = useState(0);

  useEffect(() => {
    const measure = () => {
      if (!outer.current || !inner.current) return;
      const diff = inner.current.offsetWidth - outer.current.clientWidth;
      set_distance(diff > 1 ? Math.ceil(diff) + 8 : 0);
    };
    measure();
    if (typeof ResizeObserver === 'undefined' || !outer.current) return;
    const observer = new ResizeObserver(measure);
    observer.observe(outer.current);
    return () => observer.disconnect();
  }, [children]);

  const style = { '--slide_distance': `-${distance}px`, '--slide_time': `${Math.max(7, distance / 18 + 5)}s` } as CSSProperties;
  return (
    <span ref={outer} className={`marquee${distance > 0 ? ' marquee_sliding' : ''} ${className}`.trim()} style={style} title={distance > 0 ? children : undefined}>
      <span ref={inner} className="marquee_inner">{children}</span>
    </span>
  );
}
