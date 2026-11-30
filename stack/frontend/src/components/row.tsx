import type { HTMLAttributes, ReactNode } from 'react';

export type RowJustify = 'start' | 'center' | 'end' | 'between' | 'around' | 'evenly';

interface RowProps extends HTMLAttributes<HTMLDivElement> {
  justify?: RowJustify;
  wrap?: boolean;
  children: ReactNode;
}

export function Row({ justify = 'between', wrap = false, className, children, ...rest }: RowProps) {
  const class_names = ['row', `row_${justify}`];
  if (wrap) class_names.push('row_wrap');
  if (className) class_names.push(className);
  return (
    <div {...rest} className={class_names.join(' ')}>
      {children}
    </div>
  );
}
