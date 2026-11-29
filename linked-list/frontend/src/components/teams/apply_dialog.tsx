'use client';

import { Banner } from '@/components/common/banner';
import { Button } from '@/components/common/button';
import { Modal } from '@/components/common/modal';
import { SelectField } from '@/components/common/select_field';
import { TextArea } from '@/components/common/text_field';
import { api } from '@/services/api';
import { use_form } from '@/shared/hooks/use_form';
import { use_sports } from '@/shared/hooks/use_sports';
import { use_toast } from '@/state/toast_context';
import type { Team } from '@/types/api';

type Values = Record<string, string>;

export function ApplyDialog({ team, open, on_close, on_done }: { team: Team; open: boolean; on_close: () => void; on_done: () => void }) {
  const toast = use_toast();
  const { values, set, errors, submit, submitting, form_error } = use_form<Values>({ preferred_position_id: '', message: '' });
  const { positions_for } = use_sports();

  const send = (event: React.FormEvent) => {
    event.preventDefault();
    submit(async (current) => {
      await api.post('/applications', { team_id: team.id, preferred_position_id: current.preferred_position_id, message: current.message });
      toast.success('Application sent.');
      on_done();
    }, values);
  };

  return (
    <Modal
      open={open}
      title={`Apply To ${team.name}`}
      on_close={on_close}
      size="sm"
      dismissible={false}
      footer={
        <>
          <Button onClick={on_close} disabled={submitting}>Cancel</Button>
          <Button variant="primary" loading={submitting} onClick={send}>Send Application</Button>
        </>
      }
    >
      <form onSubmit={send} noValidate>
        {form_error ? <Banner tone="error">{form_error}</Banner> : null}
        <SelectField label="Preferred Position" value={values.preferred_position_id} on_change={(value) => set('preferred_position_id', value)} options={positions_for(team.sport_id)} error={errors.preferred_position_id} />
        <TextArea label="Message To The Coach" value={values.message} on_change={(value) => set('message', value)} error={errors.message} maxLength={500} />
        {errors.team_id ? <Banner tone="error">{errors.team_id}</Banner> : null}
      </form>
    </Modal>
  );
}
