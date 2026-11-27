import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from '../api/client';
import type { Disease, Meta } from '../api/types';
import { use_auth } from './auth';

interface MetaApi {
  meta: Meta | null;
  disease_id: number | null;
  disease: Meta['diseases'][number] | null;
  set_disease_id: (id: number) => void;
  reload: () => void;
}

const MetaContext = createContext<MetaApi | null>(null);
const STORAGE_KEY = 'trace_net_disease';

function read_stored(): number | null {
  try {
    const value = Number(window.localStorage.getItem(STORAGE_KEY));
    return Number.isInteger(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

export function MetaProvider({ children }: { children: ReactNode }) {
  const { user } = use_auth();
  const [meta, set_meta] = useState<Meta | null>(null);
  const [selected, set_selected] = useState<number | null>(read_stored);
  const [tick, set_tick] = useState(0);

  useEffect(() => {
    if (!user) {
      set_meta(null);
      return;
    }
    let active = true;
    api
      .get<Meta>('/meta')
      .then((value) => active && set_meta(value))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [user, tick]);

  const disease_id = useMemo(() => {
    if (!meta || meta.diseases.length === 0) return null;
    return meta.diseases.some((item) => item.id === selected) ? selected : meta.diseases[0].id;
  }, [meta, selected]);

  const set_disease_id = useCallback((id: number) => {
    set_selected(id);
    try {
      window.localStorage.setItem(STORAGE_KEY, String(id));
    } catch {
      return;
    }
  }, []);

  const reload = useCallback(() => set_tick((value) => value + 1), []);
  const disease = meta?.diseases.find((item) => item.id === disease_id) ?? null;
  const value = useMemo(() => ({ meta, disease_id, disease, set_disease_id, reload }), [meta, disease_id, disease, set_disease_id, reload]);
  return <MetaContext.Provider value={value}>{children}</MetaContext.Provider>;
}

export function use_meta(): MetaApi {
  const value = useContext(MetaContext);
  if (!value) throw new Error('use_meta needs MetaProvider');
  return value;
}

export type { Disease };
