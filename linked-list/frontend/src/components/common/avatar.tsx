import type { CSSProperties } from 'react';
import { asset_url } from '@/services/api';
import { initials_of } from '@/shared/utils/format';

export function Avatar({ name, src, size = 'md' }: { name: string; src?: string | null; size?: 'sm' | 'md' | 'lg' | 'xl' }) {
  const url = asset_url(src);
  const style = {} as CSSProperties;
  return (
    <span className={`avatar avatar_${size}`} style={style}>
      {url ? <img src={url} alt={`Photo of ${name}`} loading="lazy" width={96} height={96} /> : <span aria-hidden="true">{initials_of(name)}</span>}
    </span>
  );
}
