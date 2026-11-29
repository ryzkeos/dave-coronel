'use client';

import { Banner } from '@/components/common/banner';
import { Button } from '@/components/common/button';
import { FormGrid } from '@/components/common/form_layout';
import { Modal } from '@/components/common/modal';
import { SelectField } from '@/components/common/select_field';
import { DateTimeField } from '@/components/common/date_time_field';
import { TextArea, TextField } from '@/components/common/text_field';
import { api } from '@/services/api';
import { use_form } from '@/shared/hooks/use_form';
import { from_local_input, to_local_input } from '@/shared/utils/format';
import { EVENT_STATUS_OPTIONS, EVENT_TYPE_OPTIONS, HOME_AWAY_OPTIONS } from '@/shared/utils/options';
import { use_toast } from '@/state/toast_context';
import type { Team, TeamEvent } from '@/types/api';

type Values = Record<string, string>;

const initial = (event?: TeamEvent, team_id?: number): Values => ({
  team_id: String(event?.team_id ?? team_id ?? ''),
  type: event?.type ?? 'practice',
  title: event?.title ?? '',
  description: event?.description ?? '',
  location: event?.location ?? '',
  opponent: event?.opponent ?? '',
  home_away: event?.home_away ?? '',
  start_at: to_local_input(event?.start_at),
  end_at: to_local_input(event?.end_at),
  status: event?.status ?? 'scheduled',
  score_for: event?.score_for !== null && event?.score_for !== undefined ? String(event.score_for) : '',
  score_against: event?.score_against !== null && event?.score_against !== undefined ? String(event.score_against) : '',
});

type Props = { open: boolean; event?: TeamEvent; teams: Team[]; default_team_id?: number; on_close: () => void; on_saved: () => void };

export function EventFormDialog({ open, event, teams, default_team_id, on_close, on_saved }: Props) {
  const toast = use_toast();
  const { values, set, errors, submit, submitting, form_error } = use_form<Values>(initial(event, default_team_id));
  const editing = Boolean(event);
  const is_game = values.type === 'game';

  const save = (submit_event: React.FormEvent) => {
    submit_event.preventDefault();
    submit(async (current) => {
      const body: Record<string, unknown> = { ...current, start_at: from_local_input(current.start_at), end_at: from_local_input(current.end_at) };
      if (current.type !== 'game') {
        body.opponent = '';
        body.home_away = '';
        body.score_for = '';
        body.score_against = '';
      }
      if (editing) delete body.team_id;
      if (editing) await api.put(`/events/${event!.id}`, body);
      else await api.post('/events', body);
      toast.success(editing ? 'Event updated.' : 'Event created.');
      on_saved();
    }, values);
  };

  return (
    <Modal
      open={open}
      title={editing ? 'Edit Event' : 'New Event'}
      on_close={on_close}
      dismissible={false}
      footer={
        <>
          <Button onClick={on_close} disabled={submitting}>Cancel</Button>
          <Button variant="primary" loading={submitting} onClick={save}>{editing ? 'Save Changes' : 'Create Event'}</Button>
        </>
      }
    >
      <form onSubmit={save} noValidate>
        {form_error ? <Banner tone="error">{form_error}</Banner> : null}
        <FormGrid>
          <SelectField label="Team" required disabled={editing} value={values.team_id} on_change={(value) => set('team_id', value)} options={teams.map((team) => ({ value: String(team.id), label: `${team.name} (${team.season})` }))} error={errors.team_id} />
          <SelectField label="Type" required value={values.type} on_change={(value) => set('type', value)} options={EVENT_TYPE_OPTIONS} error={errors.type} />
        </FormGrid>
        <TextField label="Title" required value={values.title} on_change={(value) => set('title', value)} error={errors.title} maxLength={120} />
        <FormGrid>
          <DateTimeField label="Start" required value={values.start_at} on_change={(value) => set('start_at', value)} error={errors.start_at} />
          <DateTimeField label="End" required value={values.end_at} on_change={(value) => set('end_at', value)} error={errors.end_at} />
        </FormGrid>
        <TextField label="Location" value={values.location} on_change={(value) => set('location', value)} error={errors.location} maxLength={160} />
        {is_game ? (
          <FormGrid>
            <TextField label="Opponent" required value={values.opponent} on_change={(value) => set('opponent', value)} error={errors.opponent} maxLength={100} />
            <SelectField label="Home Or Away" value={values.home_away} on_change={(value) => set('home_away', value)} options={HOME_AWAY_OPTIONS} error={errors.home_away} />
          </FormGrid>
        ) : null}
        {editing ? (
          <FormGrid>
            <SelectField label="Status" value={values.status} on_change={(value) => set('status', value)} options={EVENT_STATUS_OPTIONS} error={errors.status} />
            {is_game ? <TextField label="Score For" type="number" inputMode="numeric" value={values.score_for} on_change={(value) => set('score_for', value)} error={errors.score_for} /> : null}
            {is_game ? <TextField label="Score Against" type="number" inputMode="numeric" value={values.score_against} on_change={(value) => set('score_against', value)} error={errors.score_against} /> : null}
          </FormGrid>
        ) : null}
        <TextArea label="Description" value={values.description} on_change={(value) => set('description', value)} error={errors.description} maxLength={1000} />
      </form>
    </Modal>
  );
}
