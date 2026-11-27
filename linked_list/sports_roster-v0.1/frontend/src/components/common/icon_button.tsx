'use client';

import type { ButtonHTMLAttributes } from 'react';
import { format_text } from '@/shared/utils/format_text';
import { Icon, type IconName } from './icon';

type Props = {
  icon: IconName;
  label: string;
  tone?: 'default' | 'danger';
  disabled_reason?: string;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'aria-label'>;

export function IconButton({ icon, label, tone = 'default', disabled_reason, className = '', type = 'button', disabled, ...rest }: Props) {
  const text = format_text(label);
  return (
    <button
      {...rest}
      type={type}
      className={`icon_btn${tone === 'danger' ? ' icon_btn_danger' : ''} ${className}`.trim()}
      aria-label={text}
      title={disabled && disabled_reason ? format_text(disabled_reason) : text}
      disabled={disabled}
    >
      <Icon name={icon} />
    </button>
  );
}
