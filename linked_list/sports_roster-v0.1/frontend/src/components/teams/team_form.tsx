'use client';

import { Banner } from '@/components/common/banner';
import { Button } from '@/components/common/button';
import { CheckField } from '@/components/common/check_field';
import { FormGrid } from '@/components/common/form_layout';
import { Modal } from '@/components/common/modal';
import { SelectField } from '@/components/common/select_field';
import { TextArea, TextField } from '@/components/common/text_field';
import { api } from '@/services/api';
import { use_async } from '@/shared/hooks/use_async';
import { use_form } from '@/shared/hooks/use_form';
import { use_sports } from '@/shared/hooks/use_sports';
import { DIVISION_OPTIONS } from '@/shared/utils/options';
import { use_toast } from '@/state/toast_context';
import { use_auth } from '@/state/auth_context';
import type { Team } from '@/types/api';

type Coach = { id: number; display_name: string; email: string };
type Values = Record<string, string | boolean>;

const initial = (team?: Team): Values => ({
  name: team?.name ?? '',
  sport_id: team ? String(team.sport_id) : '',
  season: team?.season ?? String(new Date().getFullYear()),
  division: team?.division ?? 'mixed',
  min_age: team?.min_age ? String(team.min_age) : '',
  max_age: team?.max_age ? String(team.max_age) : '',
  coach_id: team?.coach_id ? String(team.coach_id) : '',
  roster_limit: team?.roster_limit ? String(team.roster_limit) : '',
  home_venue: team?.home_venue ?? '',
  description: team?.description ?? '',
  is_active: team ? team.is_active : true,
});

type Props = { open: boolean; team?: Team; on_close: () => void; on_saved: (team: Team) => void };

export function TeamFormDialog({ open, team, on_close, on_saved }: Props) {
  const { user } = use_auth();
  const toast = use_toast();
  const admin = user?.role === 'admin';
  const form = use_form<Values>(initial(team));
  const { values, set, errors, submitting, submit, form_error } = form;
  const { sports } = use_sports();
  const coaches = use_async((signal) => (admin ? api.get<Coach[]>('/users/coaches', undefined, signal) : Promise.resolve([] as Coach[])), [admin]);
  const editing = Boolean(team);
  const sport = sports.find((item) => String(item.id) === values.sport_id);

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    submit(async (current) => {
      const body: Record<string, unknown> = admin
        ? { name: current.name, sport_id: current.sport_id, season: current.season, division: current.division, min_age: current.min_age, max_age: current.max_age, coach_id: current.coach_id, roster_limit: current.roster_limit, home_venue: current.home_venue, description: current.description }
        : { home_venue: current.home_venue, description: current.description };
      if (editing && admin) body.is_active = current.is_active;
      const saved = editing ? await api.put<Team>(`/teams/${team!.id}`, body) : await api.post<Team>('/teams', body);
      toast.success(editing ? 'Team updated.' : 'Team created.');
      on_saved(saved);
    }, values);
  };

  return (
    <Modal
      open={open}
      title={editing ? 'Edit Team' : 'New Team'}
      on_close={on_close}
      dismissible={false}
      footer={
        <>
          <Button onClick={on_close} disabled={submitting}>Cancel</Button>
          <Button variant="primary" loading={submitting} onClick={save}>{editing ? 'Save Changes' : 'Create Team'}</Button>
        </>
      }
    >
      <form onSubmit={save} noValidate>
        {form_error ? <Banner tone="error">{form_error}</Banner> : null}
        {admin ? (
          <>
            <FormGrid>
              <TextField label="Team Name" name="name" required value={values.name as string} on_change={(value) => set('name', value)} error={errors.name} maxLength={80} />
              <SelectField label="Sport" name="sport_id" required value={values.sport_id as string} on_change={(value) => set('sport_id', value)} options={sports.filter((item) => item.is_active || String(item.id) === values.sport_id).map((item) => ({ value: String(item.id), label: item.name }))} error={errors.sport_id} disabled={editing && (team?.roster_count ?? 0) > 0} />
              <TextField label="Season" name="season" required value={values.season as string} on_change={(value) => set('season', value)} error={errors.season} maxLength={20} />
              <SelectField label="Division" name="division" value={values.division as string} on_change={(value) => set('division', value)} options={DIVISION_OPTIONS} error={errors.division} />
              <TextField label="Minimum Age" name="min_age" type="number" inputMode="numeric" value={values.min_age as string} on_change={(value) => set('min_age', value)} error={errors.min_age} />
              <TextField label="Maximum Age" name="max_age" type="number" inputMode="numeric" value={values.max_age as string} on_change={(value) => set('max_age', value)} error={errors.max_age} />
              <SelectField label="Coach" name="coach_id" value={values.coach_id as string} on_change={(value) => set('coach_id', value)} options={(coaches.data ?? []).map((coach) => ({ value: String(coach.id), label: coach.display_name }))} error={errors.coach_id} />
              <TextField label={sport ? `Roster Limit (Default ${sport.roster_limit})` : 'Roster Limit'} name="roster_limit" type="number" inputMode="numeric" value={values.roster_limit as string} on_change={(value) => set('roster_limit', value)} error={errors.roster_limit} />
            </FormGrid>
          </>
        ) : null}
        <TextField label="Home Venue" name="home_venue" value={values.home_venue as string} on_change={(value) => set('home_venue', value)} error={errors.home_venue} maxLength={120} />
        <TextArea label="Description" name="description" value={values.description as string} on_change={(value) => set('description', value)} error={errors.description} maxLength={500} />
        {editing && admin ? <CheckField label="Team Is Active" checked={values.is_active as boolean} on_change={(checked) => set('is_active', checked)} /> : null}
      </form>
    </Modal>
  );
}
