'use client';

import { Row } from '@/components/common/row';
import { Banner } from '@/components/common/banner';
import { Button } from '@/components/common/button';
import { DefinitionList } from '@/components/common/definition_list';
import { FormActions } from '@/components/common/form_layout';
import { SectionHead } from '@/components/common/section_head';
import { PasswordField, TextField } from '@/components/common/text_field';
import { api } from '@/services/api';
import { use_form } from '@/shared/hooks/use_form';
import { format_date } from '@/shared/utils/format';
import { ROLE_LABELS } from '@/shared/utils/role';
import { use_auth } from '@/state/auth_context';
import { use_toast } from '@/state/toast_context';

type Values = Record<string, string>;

export function AccountPanel({ show_name_form }: { show_name_form: boolean }) {
  const { user, refresh } = use_auth();
  const toast = use_toast();
  const name_form = use_form<Values>({ display_name: user?.display_name ?? '' });
  const password_form = use_form<Values>({ current_password: '', new_password: '', confirm_password: '' });
  if (!user) return null;

  const save_name = (event: React.FormEvent) => {
    event.preventDefault();
    name_form.submit(async (values) => {
      await api.put('/auth/me', values);
      await refresh();
      toast.success('Name updated.');
    }, name_form.values);
  };

  const save_password = (event: React.FormEvent) => {
    event.preventDefault();
    password_form.submit(async (values) => {
      if (values.new_password !== values.confirm_password) {
        const { ApiRequestError } = await import('@/services/api');
        throw new ApiRequestError(422, 'validation_error', 'Check the highlighted fields.', { confirm_password: 'Passwords do not match.' });
      }
      await api.post('/auth/password', { current_password: values.current_password, new_password: values.new_password });
      password_form.set_values({ current_password: '', new_password: '', confirm_password: '' });
      toast.success('Password changed.');
    }, password_form.values);
  };

  return (
    <Row justify="center" wrap className="detail_grid">
      <section className="card">
        <SectionHead title="Account" />
        <DefinitionList items={[{ label: 'Name', value: user.display_name }, { label: 'Email', value: user.email }, { label: 'Role', value: ROLE_LABELS[user.role] }, { label: 'Last Sign In', value: format_date(user.last_login_at) }]} />
        {show_name_form ? (
          <form onSubmit={save_name} noValidate>
            {name_form.form_error ? <Banner tone="error">{name_form.form_error}</Banner> : null}
            <TextField label="Display Name" required value={name_form.values.display_name} on_change={(value) => name_form.set('display_name', value)} error={name_form.errors.display_name} maxLength={100} />
            <FormActions><Button type="submit" variant="primary" loading={name_form.submitting}>Save Name</Button></FormActions>
          </form>
        ) : null}
      </section>
      <section className="card">
        <SectionHead title="Change Password" />
        <form onSubmit={save_password} noValidate>
          {password_form.form_error ? <Banner tone="error">{password_form.form_error}</Banner> : null}
          <PasswordField label="Current Password" autoComplete="current-password" required value={password_form.values.current_password} on_change={(value) => password_form.set('current_password', value)} error={password_form.errors.current_password} />
          <PasswordField label="New Password" autoComplete="new-password" required show_help value={password_form.values.new_password} on_change={(value) => password_form.set('new_password', value)} error={password_form.errors.new_password} />
          <PasswordField label="Confirm New Password" autoComplete="new-password" required show_help value={password_form.values.confirm_password} on_change={(value) => password_form.set('confirm_password', value)} error={password_form.errors.confirm_password} />
          <FormActions><Button type="submit" variant="primary" loading={password_form.submitting}>Change Password</Button></FormActions>
        </form>
      </section>
    </Row>
  );
}
