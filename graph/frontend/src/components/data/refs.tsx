import { useEffect, useState } from 'react';
import { api } from '../../api/client';
import type { ListResponse } from '../../api/types';
import { use_meta } from '../../state/meta';

export type RefKind = 'people' | 'places' | 'households' | 'diseases' | 'cases' | 'staff' | 'hospitals';

export interface RefOption {
  value: number;
  label: string;
}

const cache = new Map<string, Promise<RefOption[]>>();

export function invalidate_refs() {
  cache.clear();
}

type Row = Record<string, unknown>;
const str = (value: unknown) => String(value ?? '');

function load(kind: Exclude<RefKind, 'staff'>): Promise<RefOption[]> {
  const hit = cache.get(kind);
  if (hit) return hit;
  const path = kind === 'hospitals' ? '/places' : `/${kind}`;
  const params = kind === 'hospitals' ? { limit: 500, type: 'hospital' } : { limit: 500 };
  const request = api.get<ListResponse<Row>>(path, params).then((response) =>
    response.items.map((row) => {
      const value = Number(row.id);
      if (kind === 'people') return { value, label: `${str(row.full_name)} (${str(row.barangay)})` };
      if (kind === 'cases') return { value, label: `Case ${value}: ${str(row.person_name)}` };
      return { value, label: str(row.name) };
    }),
  );
  request.catch(() => cache.delete(kind));
  cache.set(kind, request);
  return request;
}

export function use_ref_options(kind: RefKind): RefOption[] {
  const { meta } = use_meta();
  const [options, set_options] = useState<RefOption[]>([]);
  useEffect(() => {
    if (kind === 'staff') return;
    let active = true;
    load(kind)
      .then((value) => active && set_options(value))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [kind]);
  if (kind === 'staff') return (meta?.staff ?? []).map((item) => ({ value: item.id, label: item.name }));
  return options;
}
