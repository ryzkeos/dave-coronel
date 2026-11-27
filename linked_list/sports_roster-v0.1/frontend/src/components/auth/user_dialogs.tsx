'use client';

import { Banner } from '@/components/common/banner';
import { Button } from '@/components/common/button';
import { CheckField } from '@/components/common/check_field';
import { Modal } from '@/components/common/modal';
import { SelectField } from '@/components/common/select_field';
import { PasswordField, TextField } from '@/components/common/text_field';
import { api } from '@/services/api';
import { use_form } from '@/shared/hooks/use_form';
import { STAFF_ROLE_OPTIONS } from '@/shared/utils/options';
import { use_toast } from '@/state/toast_context';
import type { ManagedUser } from '@/types/api';

type Values = Record<string, string | boolean>;

export function UserDialog({ user, own_id, on_close, on_saved }: { user?: ManagedUser; own_id: number; on_close: () => void; on_saved: () => void }) {
  const toast = use_toast();
  const { values, set, errors, submit, submitting, form_error } = use_form<Values>({
    email: user?.email ?? '',
    display_name: user?.display_name ?? '',
    role: user?.role ?? 'coach',
    password: '',
    is_active: user ? user.is_active : true,
  });
  const is_player = user?.role === 'player';
  const is_self = user?.id === own_id;
  const save = (event: React.FormEvent) => {
    event.preventDefault();
    submit(async (current) => {
      if (user) {
        const body: Record<string, unknown> = { display_name: current.display_name, is_active: current.is_active };
        if (!is_player) body.role = current.role;
        await api.put(`/users/${user.id}`, body);
      } else {
        await api.post('/users', { email: current.email, display_name: current.display_name, role: current.role, password: current.password });
      }
      toast.success(user ? 'User updated.' : 'User created.');
      on_saved();
    }, values);
  };
  return (
    <Modal open title={user ? 'Edit User' : 'New User'} on_close={on_close} size="sm" dismissible={false} footer={<><Button onClick={on_close} disabled={submitting}>Cancel</Button><Button variant="primary" loading={submitting} onClick={save}>{user ? 'Save Changes' : 'Create User'}</Button></>}>
      <form onSubmit={save} noValidate>
        {form_error ? <Banner tone="error">{form_error}</Banner> : null}
        {!user ? <TextField label="Email" type="email" required value={values.email as string} on_change={(value) => set('email', value)} error={errors.email} /> : null}
        <TextField label="Display Name" required value={values.display_name as string} on_change={(value) => set('display_name', value)} error={errors.display_name} maxLength={100} />
        {!is_player ? <SelectField label="Role" required value={values.role as string} on_change={(value) => set('role', value)} options={STAFF_ROLE_OPTIONS} error={errors.role} disabled={is_self} /> : null}
        {!user ? <PasswordField label="Password" autoComplete="new-password" required show_help value={values.password as string} on_change={(value) => set('password', value)} error={errors.password} /> : null}
        {user ? <CheckField label="Account Is Active" checked={values.is_active as boolean} on_change={(checked) => set('is_active', checked)} disabled={is_self} /> : null}
      </form>
    </Modal>
  );
}

export function ResetPasswordDialog({ user, on_close }: { user: ManagedUser; on_close: () => void }) {
  const toast = use_toast();
  const { values, set, errors, submit, submitting, form_error } = use_form<Values>({ password: '' });
  const save = (event: React.FormEvent) => {
    event.preventDefault();
    submit(async (current) => {
      await api.post(`/users/${user.id}/password`, current);
      toast.success('Password reset. The user must sign in again.');
      on_close();
    }, values);
  };
  return (
    <Modal open title={`Reset Password For ${user.display_name}`} on_close={on_close} size="sm" dismissible={false} footer={<><Button onClick={on_close} disabled={submitting}>Cancel</Button><Button variant="primary" loading={submitting} onClick={save}>Reset Password</Button></>}>
      <form onSubmit={save} noValidate>
        {form_error ? <Banner tone="error">{form_error}</Banner> : null}
        <PasswordField label="New Password" autoComplete="new-password" required show_help value={values.password as string} on_change={(value) => set('password', value)} error={errors.password} />
      </form>
    </Modal>
  );
}
