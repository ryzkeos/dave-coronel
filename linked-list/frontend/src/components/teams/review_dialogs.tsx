'use client';

import { Banner } from '@/components/common/banner';
import { Button } from '@/components/common/button';
import { Modal } from '@/components/common/modal';
import { SelectField } from '@/components/common/select_field';
import { TextArea, TextField } from '@/components/common/text_field';
import { api } from '@/services/api';
import { use_form } from '@/shared/hooks/use_form';
import { use_sports } from '@/shared/hooks/use_sports';
import { use_toast } from '@/state/toast_context';
import type { Application } from '@/types/api';

type Values = Record<string, string>;

export function ApproveDialog({ application, open, on_close, on_done }: { application: Application; open: boolean; on_close: () => void; on_done: () => void }) {
  const toast = use_toast();
  const { sports, positions_for } = use_sports();
  const sport = sports.find((item) => item.id === application.sport_id);
  const { values, set, errors, submit, submitting, form_error } = use_form<Values>({
    position_id: application.preferred_position_id ? String(application.preferred_position_id) : '',
    jersey_number: application.preferred_jersey_number !== null ? String(application.preferred_jersey_number) : '',
    review_note: '',
  });

  const approve = (event: React.FormEvent) => {
    event.preventDefault();
    submit(async (current) => {
      await api.post(`/applications/${application.id}/approve`, current);
      toast.success(`${application.player_name} joined ${application.team_name}.`);
      on_done();
    }, values);
  };

  return (
    <Modal
      open={open}
      title={`Approve ${application.player_name}`}
      on_close={on_close}
      size="sm"
      dismissible={false}
      footer={
        <>
          <Button onClick={on_close} disabled={submitting}>Cancel</Button>
          <Button variant="primary" icon="check" loading={submitting} onClick={approve}>Approve And Add</Button>
        </>
      }
    >
      <form onSubmit={approve} noValidate>
        {form_error ? <Banner tone="error">{form_error}</Banner> : null}
        <SelectField label="Position" required value={values.position_id} on_change={(value) => set('position_id', value)} options={positions_for(application.sport_id)} error={errors.position_id} />
        <TextField label={sport ? `Jersey Number (${sport.jersey_min} To ${sport.jersey_max})` : 'Jersey Number'} required type="number" inputMode="numeric" value={values.jersey_number} on_change={(value) => set('jersey_number', value)} error={errors.jersey_number} />
        <TextArea label="Note To The Player" value={values.review_note} on_change={(value) => set('review_note', value)} error={errors.review_note} rows={2} maxLength={500} />
      </form>
    </Modal>
  );
}

export function RejectDialog({ application, open, on_close, on_done }: { application: Application; open: boolean; on_close: () => void; on_done: () => void }) {
  const toast = use_toast();
  const { values, set, errors, submit, submitting, form_error } = use_form<Values>({ review_note: '' });

  const reject = (event: React.FormEvent) => {
    event.preventDefault();
    submit(async (current) => {
      await api.post(`/applications/${application.id}/reject`, current);
      toast.success('Application rejected.');
      on_done();
    }, values);
  };

  return (
    <Modal
      open={open}
      title={`Reject ${application.player_name}`}
      on_close={on_close}
      size="sm"
      dismissible={false}
      footer={
        <>
          <Button onClick={on_close} disabled={submitting}>Cancel</Button>
          <Button variant="danger" icon="x" loading={submitting} onClick={reject}>Reject Application</Button>
        </>
      }
    >
      <form onSubmit={reject} noValidate>
        {form_error ? <Banner tone="error">{form_error}</Banner> : null}
        <TextArea label="Reason" required value={values.review_note} on_change={(value) => set('review_note', value)} error={errors.review_note} maxLength={500} />
      </form>
    </Modal>
  );
}
