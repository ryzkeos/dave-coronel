'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiRequestError } from '@/services/api';

export type AsyncState<T> = {
  status: 'loading' | 'error' | 'success';
  data: T | null;
  error: ApiRequestError | null;
  reload: () => void;
  set_data: (next: T | null) => void;
};

export function use_async<T>(loader: (signal: AbortSignal) => Promise<T>, deps: ReadonlyArray<unknown>): AsyncState<T> {
  const [state, set_state] = useState<{ status: 'loading' | 'error' | 'success'; data: T | null; error: ApiRequestError | null }>({
    status: 'loading',
    data: null,
    error: null,
  });
  const [tick, set_tick] = useState(0);
  const loader_ref = useRef(loader);
  loader_ref.current = loader;

  useEffect(() => {
    const controller = new AbortController();
    set_state((previous) => ({ ...previous, status: 'loading', error: null }));
    loader_ref
      .current(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) set_state({ status: 'success', data, error: null });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        const known = error instanceof ApiRequestError ? error : new ApiRequestError(0, 'unknown', 'Something went wrong. Please try again.');
        set_state((previous) => ({ ...previous, status: 'error', error: known }));
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  const reload = useCallback(() => set_tick((value) => value + 1), []);
  const set_data = useCallback((next: T | null) => set_state((previous) => ({ ...previous, data: next })), []);
  return { ...state, reload, set_data };
}
