'use client';

import { FormActions } from '@/components/common/form_layout';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthCard } from '@/components/auth/auth_card';
import { Banner } from '@/components/common/banner';
import { Button } from '@/components/common/button';
import { PasswordField, TextField } from '@/components/common/text_field';
import { APP_NAME } from '@/config/env';
import { use_form } from '@/shared/hooks/use_form';
import { use_auth } from '@/state/auth_context';

export default function LoginPage() {
  const { login } = use_auth();
  const router = useRouter();
  const { values, set, errors, submit, submitting, form_error } = use_form<Record<string, string>>({ email: '', password: '' });

  const sign_in = (event: React.FormEvent) => {
    event.preventDefault();
    submit(async (current) => {
      await login(current.email, current.password);
      router.replace('/');
    }, values);
  };

  return (
    <AuthCard title="Welcome Back" subtitle={`Sign in to ${APP_NAME}.`} footer={<>New player? <Link href="/register">Create Account</Link></>}>
      <form onSubmit={sign_in} noValidate>
        {form_error ? <Banner tone="error">{form_error}</Banner> : null}
        <TextField label="Email" name="email" type="email" autoComplete="email" required value={values.email} on_change={(value) => set('email', value)} error={errors.email} />
        <PasswordField label="Password" name="password" autoComplete="current-password" required value={values.password} on_change={(value) => set('password', value)} error={errors.password} />
        <FormActions><Button type="submit" variant="primary" loading={submitting}>Sign In</Button></FormActions>
      </form>
    </AuthCard>
  );
}
