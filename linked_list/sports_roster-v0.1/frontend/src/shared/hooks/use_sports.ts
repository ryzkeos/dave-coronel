'use client';

import { api } from '@/services/api';
import type { Sport } from '@/types/api';
import { use_async } from './use_async';

export function use_sports(include_inactive = false) {
  const state = use_async((signal) => api.get<Sport[]>('/sports', include_inactive ? { all: 1 } : undefined, signal), [include_inactive]);
  const sports = state.data ?? [];
  const sport_options = sports.map((sport) => ({ value: String(sport.id), label: sport.name }));
  const positions_for = (sport_id: string | number | null | undefined) =>
    (sports.find((sport) => String(sport.id) === String(sport_id))?.positions ?? []).map((position) => ({ value: String(position.id), label: `${position.name} (${position.abbreviation})` }));
  return { state, sports, sport_options, positions_for };
}
