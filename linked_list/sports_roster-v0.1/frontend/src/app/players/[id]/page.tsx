'use client';

import { useParams } from 'next/navigation';
import { useState } from 'react';
import { RoleGate } from '@/components/auth/role_gate';
import { AsyncView } from '@/components/common/async_view';
import { Button } from '@/components/common/button';
import { PageHead } from '@/components/common/page_head';
import { SkeletonRows } from '@/components/common/skeleton';
import { PlayerEditDialog } from '@/components/players/player_edit_dialog';
import { PlayerView } from '@/components/players/player_view';
import { api } from '@/services/api';
import { use_async } from '@/shared/hooks/use_async';
import { full_name } from '@/shared/utils/format';
import { use_auth } from '@/state/auth_context';
import type { PlayerDetail } from '@/types/api';

export default function PlayerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = use_auth();
  const [editing, set_editing] = useState(false);
  const state = use_async((signal) => api.get<PlayerDetail>(`/players/${id}`, undefined, signal), [id]);
  return (
    <RoleGate roles={['admin', 'coach']}>
      <AsyncView state={state} skeleton={<SkeletonRows rows={6} />}>
        {(player) => (
          <>
            <PageHead
              title={full_name(player.first_name, player.last_name, player.middle_name)}
              raw_title
              subtitle={player.email}
              back_href="/players"
              actions={user?.role === 'admin' ? <Button icon="edit" short_label="Edit" onClick={() => set_editing(true)}>Edit Player</Button> : undefined}
            />
            <PlayerView player={player} />
            {editing ? <PlayerEditDialog player={player} on_close={() => set_editing(false)} on_saved={state.reload} /> : null}
          </>
        )}
      </AsyncView>
    </RoleGate>
  );
}
