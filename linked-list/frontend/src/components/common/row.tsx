import type { ReactNode } from 'react';

export type RowJustify = 'start' | 'center' | 'end' | 'between' | 'around' | 'evenly';

type Props = {
  justify?: RowJustify;
  wrap?: boolean;
  as?: 'div' | 'nav' | 'ul';
  className?: string;
  children: ReactNode;
  'aria-label'?: string;
  role?: string;
};

export function Row({ justify = 'start', wrap = false, as: Tag = 'div', className = '', children, ...rest }: Props) {
  const classes = `row row_${justify}${wrap ? ' row_wrap' : ''} ${className}`.trim();
  return <Tag className={classes} {...rest}>{children}</Tag>;
}
