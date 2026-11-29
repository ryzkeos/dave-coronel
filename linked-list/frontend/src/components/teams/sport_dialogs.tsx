'use client';

import { Banner } from '@/components/common/banner';
import { Button } from '@/components/common/button';
import { FormGrid } from '@/components/common/form_layout';
import { Modal } from '@/components/common/modal';
import { TextField } from '@/components/common/text_field';
import { api } from '@/services/api';
import { use_form } from '@/shared/hooks/use_form';
import { use_toast } from '@/state/toast_context';
import type { Position, Sport } from '@/types/api';

type Values = Record<string, string>;

export function SportDialog({ sport, on_close, on_saved }: { sport?: Sport; on_close: () => void; on_saved: () => void }) {
  const toast = use_toast();
  const { values, set, errors, submit, submitting, form_error } = use_form<Values>({
    name: sport?.name ?? '',
    roster_limit: sport ? String(sport.roster_limit) : '',
    players_on_field: sport ? String(sport.players_on_field) : '',
    jersey_min: sport ? String(sport.jersey_min) : '0',
    jersey_max: sport ? String(sport.jersey_max) : '99',
  });
  const save = (event: React.FormEvent) => {
    event.preventDefault();
    submit(async (current) => {
      if (sport) await api.put(`/sports/${sport.id}`, current);
      else await api.post('/sports', current);
      toast.success(sport ? 'Sport updated.' : 'Sport created.');
      on_saved();
    }, values);
  };
  return (
    <Modal open title={sport ? 'Edit Sport' : 'New Sport'} on_close={on_close} size="sm" dismissible={false} footer={<><Button onClick={on_close} disabled={submitting}>Cancel</Button><Button variant="primary" loading={submitting} onClick={save}>{sport ? 'Save Changes' : 'Create Sport'}</Button></>}>
      <form onSubmit={save} noValidate>
        {form_error ? <Banner tone="error">{form_error}</Banner> : null}
        <TextField label="Sport Name" required value={values.name} on_change={(value) => set('name', value)} error={errors.name} maxLength={60} />
        <FormGrid>
          <TextField label="Roster Limit" required type="number" inputMode="numeric" value={values.roster_limit} on_change={(value) => set('roster_limit', value)} error={errors.roster_limit} />
          <TextField label="Players On Field" required type="number" inputMode="numeric" value={values.players_on_field} on_change={(value) => set('players_on_field', value)} error={errors.players_on_field} />
          <TextField label="Lowest Jersey" type="number" inputMode="numeric" value={values.jersey_min} on_change={(value) => set('jersey_min', value)} error={errors.jersey_min} />
          <TextField label="Highest Jersey" type="number" inputMode="numeric" value={values.jersey_max} on_change={(value) => set('jersey_max', value)} error={errors.jersey_max} />
        </FormGrid>
      </form>
    </Modal>
  );
}

export function PositionDialog({ sport, position, on_close, on_saved }: { sport: Sport; position?: Position; on_close: () => void; on_saved: () => void }) {
  const toast = use_toast();
  const { values, set, errors, submit, submitting, form_error } = use_form<Values>({
    name: position?.name ?? '',
    abbreviation: position?.abbreviation ?? '',
    sort_order: position ? String(position.sort_order) : String(sport.positions.length),
  });
  const save = (event: React.FormEvent) => {
    event.preventDefault();
    submit(async (current) => {
      if (position) await api.put(`/positions/${position.id}`, current);
      else await api.post(`/sports/${sport.id}/positions`, current);
      toast.success(position ? 'Position updated.' : 'Position added.');
      on_saved();
    }, values);
  };
  return (
    <Modal open title={position ? `Edit Position` : `New ${sport.name} Position`} on_close={on_close} size="sm" dismissible={false} footer={<><Button onClick={on_close} disabled={submitting}>Cancel</Button><Button variant="primary" loading={submitting} onClick={save}>{position ? 'Save Changes' : 'Add Position'}</Button></>}>
      <form onSubmit={save} noValidate>
        {form_error ? <Banner tone="error">{form_error}</Banner> : null}
        <TextField label="Position Name" required value={values.name} on_change={(value) => set('name', value)} error={errors.name} maxLength={60} />
        <FormGrid>
          <TextField label="Abbreviation" required value={values.abbreviation} on_change={(value) => set('abbreviation', value)} error={errors.abbreviation} maxLength={6} />
          <TextField label="Sort Order" type="number" inputMode="numeric" value={values.sort_order} on_change={(value) => set('sort_order', value)} error={errors.sort_order} />
        </FormGrid>
      </form>
    </Modal>
  );
}
