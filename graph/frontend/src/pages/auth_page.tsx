import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate, Link } from 'react-router-dom';
import { error_message, field_errors } from '../api/client';
import { AuthGraph } from '../components/ui/auth_graph';
import { BrandMark } from '../components/ui/brand_mark';
import { Button } from '../components/ui/button';
import { TextField } from '../components/ui/fields';
import { use_auth } from '../state/auth';

export function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const { user, login, signup } = use_auth();
  const navigate = useNavigate();
  const location = useLocation();
  const [name, set_name] = useState('');
  const [email, set_email] = useState('');
  const [password, set_password] = useState('');
  const [errors, set_errors] = useState<Record<string, string>>({});
  const [form_error, set_form_error] = useState('');
  const [busy, set_busy] = useState(false);
  const from = (location.state as { from?: string } | null)?.from ?? '/';
  if (user) return <Navigate to={from} replace />;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    set_busy(true);
    set_errors({});
    set_form_error('');
    try {
      if (mode === 'login') await login(email.trim(), password);
      else await signup(name.trim(), email.trim(), password);
      navigate(from, { replace: true });
    } catch (error) {
      const found = field_errors(error);
      set_errors(found);
      set_form_error(Object.keys(found).length ? '' : error_message(error));
    } finally {
      set_busy(false);
    }
  };

  const is_login = mode === 'login';
  return (
    <div className="auth_layout">
      <aside className="auth_art" aria-hidden="true">
        <AuthGraph />
        <div className="auth_art_copy">
          <p className="auth_art_brand">
            <BrandMark />
            <span>TraceNet</span>
          </p>
          <p className="auth_art_text">Find the source. Stop the spread.</p>
          <ul className="auth_art_legend">
            <li>
              <span className="legend_dot legend_index" />
              Index case
            </li>
            <li>
              <span className="legend_dot legend_high" />
              Close contact
            </li>
            <li>
              <span className="legend_dot legend_medium" />
              Second link
            </li>
            <li>
              <span className="legend_dot legend_low" />
              Further out
            </li>
          </ul>
        </div>
      </aside>
      <main className="auth_panel">
        <form className="auth_form" onSubmit={submit} noValidate>
          <h1 className="center_text">{is_login ? 'Sign In to TraceNet' : 'Create Your Account'}</h1>
          {form_error ? (
            <p className="form_error" role="alert">
              {form_error}
            </p>
          ) : null}
          {is_login ? null : <TextField label="Full Name" autoComplete="name" value={name} error={errors.name} onChange={(event) => set_name(event.target.value)} />}
          <TextField label="Email" type="email" autoComplete="email" value={email} error={errors.email} onChange={(event) => set_email(event.target.value)} />
          <TextField label="Password" type="password" autoComplete={is_login ? 'current-password' : 'new-password'} value={password} error={errors.password} hint={is_login ? undefined : 'Use at least 8 characters. New accounts are view only until an admin changes the role.'} onChange={(event) => set_password(event.target.value)} />
          <Button variant="primary" type="submit" block loading={busy}>
            {is_login ? 'Sign In' : 'Create Account'}
          </Button>
          <p className="center_text muted">
            {is_login ? 'New Here?' : 'Already Have an Account?'} <Link to={is_login ? '/signup' : '/login'}>{is_login ? 'Create an Account' : 'Sign In'}</Link>
          </p>
        </form>
      </main>
    </div>
  );
}
