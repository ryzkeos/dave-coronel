'use client';

import type { ReactNode } from 'react';
import type { AsyncState } from '@/shared/hooks/use_async';
import { ErrorState } from './error_state';
import { SkeletonRows } from './skeleton';

type Props<T> = {
  state: AsyncState<T>;
  is_empty?: (data: T) => boolean;
  skeleton?: ReactNode;
  empty?: ReactNode;
  children: (data: T) => ReactNode;
};

export function AsyncView<T>({ state, is_empty, skeleton, empty, children }: Props<T>) {
  if (state.data === null) {
    if (state.status === 'error') return <ErrorState error={state.error} on_retry={state.reload} />;
    return <>{skeleton ?? <SkeletonRows />}</>;
  }
  if (state.status === 'error') return <ErrorState error={state.error} on_retry={state.reload} />;
  if (is_empty?.(state.data)) return <>{empty}</>;
  return <div className={state.status === 'loading' ? 'async_refreshing' : undefined}>{children(state.data)}</div>;
}
