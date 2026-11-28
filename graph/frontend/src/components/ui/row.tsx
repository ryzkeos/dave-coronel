import type { ElementType, ReactNode } from 'react';

export type Justify = 'start' | 'center' | 'end' | 'between' | 'around' | 'evenly';

interface RowProps {
  justify?: Justify;
  wrap?: boolean;
  as?: ElementType;
  className?: string;
  children: ReactNode;
  [key: string]: unknown;
}

export function Row({ justify = 'start', wrap = false, as: Tag = 'div', className, children, ...rest }: RowProps) {
  const classes = ['row', `row_${justify}`, wrap ? 'row_wrap' : '', className ?? ''].filter(Boolean).join(' ');
  return (
    <Tag className={classes} {...rest}>
      {children}
    </Tag>
  );
}

export function ResponsiveLabel({ long, short }: { long: string; short: string }) {
  return (
    <>
      <span className="label_long">{long}</span>
      <span className="label_short">{short}</span>
    </>
  );
}
