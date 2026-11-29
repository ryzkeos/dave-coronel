import { use_auth } from '../state/auth';
import { Tag } from '../components/data/badges';

export function ProfilePage() {
  const { user } = use_auth();
  if (!user) return null;
  return (
    <div className="page">
      <div className="page_head">
        <h1>Profile</h1>
      </div>
      <section className="card stack profile_card">
        <span className="account_avatar account_avatar_large" aria-hidden="true">{user.name.slice(0, 1).toUpperCase()}</span>
        <dl className="facts">
          <div>
            <dt>Name</dt>
            <dd>{user.name}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>{user.email}</dd>
          </div>
          <div>
            <dt>Role</dt>
            <dd><Tag value={user.role === 'admin' ? 'info' : 'ok'} label={user.role.charAt(0).toUpperCase() + user.role.slice(1)} /></dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
