'use client';

import { useState } from 'react';
import { AccountPanel } from '@/components/auth/account_panel';
import { AsyncView } from '@/components/common/async_view';
import { Button } from '@/components/common/button';
import { PageHead } from '@/components/common/page_head';
import { SkeletonRows } from '@/components/common/skeleton';
import { PlayerEditDialog } from '@/components/players/player_edit_dialog';
import { PlayerView } from '@/components/players/player_view';
import { api } from '@/services/api';
import { use_async } from '@/shared/hooks/use_async';
import { use_auth } from '@/state/auth_context';
import type { PlayerDetail } from '@/types/api';

function PlayerProfile() {
  const [editing, set_editing] = useState(false);
  const state = use_async((signal) => api.get<PlayerDetail>('/players/me', undefined, signal), []);
  return (
    <AsyncView state={state} skeleton={<SkeletonRows rows={6} />}>
      {(player) => (
        <>
          <PageHead title="My Profile" subtitle="Keep your details current so coaches can reach you." actions={<Button variant="primary" icon="edit" short_label="Edit" onClick={() => set_editing(true)}>Edit Profile</Button>} />
          <PlayerView player={player} />
          <AccountPanel show_name_form={false} />
          {editing ? <PlayerEditDialog player={player} on_close={() => set_editing(false)} on_saved={state.reload} /> : null}
        </>
      )}
    </AsyncView>
  );
}

export default function ProfilePage() {
  const { user } = use_auth();
  if (!user) return null;
  if (user.role === 'player') return <PlayerProfile />;
  return (
    <>
      <PageHead title="My Profile" subtitle="Manage your account details." />
      <AccountPanel show_name_form />
    </>
  );
}
