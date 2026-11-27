'use client';

import Link from 'next/link';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { format_text } from '@/shared/utils/format_text';
import { Icon, type IconName } from './icon';
import { ResponsiveLabel } from './responsive_label';

type Variant = 'primary' | 'secondary' | 'text' | 'danger';

type Props = {
  variant?: Variant;
  icon?: IconName;
  loading?: boolean;
  full?: boolean;
  grow?: boolean;
  short_label?: string;
  href?: string;
  children: string;
  disabled_reason?: string;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'>;

export function Button({ variant = 'secondary', icon, loading = false, full = false, grow = false, short_label, href, children, disabled, disabled_reason, className = '', type = 'button', ...rest }: Props) {
  const classes = `btn btn_${variant}${full ? ' btn_full' : ''}${grow ? ' btn_grow' : ''} ${className}`.trim();
  const content: ReactNode = (
    <>
      {loading ? <span className="spinner" aria-hidden="true" /> : icon ? <Icon name={icon} /> : null}
      <span className="btn_label"><ResponsiveLabel long={children} short={short_label} /></span>
    </>
  );
  const aria_label = short_label ? format_text(children) : undefined;
  if (href && !disabled) {
    return (
      <Link href={href} className={classes} aria-label={aria_label}>
        {content}
      </Link>
    );
  }
  return (
    <button
      {...rest}
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      aria-label={aria_label}
      title={disabled && disabled_reason ? format_text(disabled_reason) : rest.title}
    >
      {content}
    </button>
  );
}
