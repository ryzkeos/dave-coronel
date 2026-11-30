'use client';

import { Modal } from '@/components/common/modal';
import { PhotoField } from '@/components/common/photo_field';
import { api } from '@/services/api';
import { full_name } from '@/shared/utils/format';
import { use_toast } from '@/state/toast_context';
import type { PlayerDetail } from '@/types/api';
import { PlayerForm } from './player_form';

type Props = { player: PlayerDetail; on_close: () => void; on_saved: () => void };

export function PlayerEditDialog({ player, on_close, on_saved }: Props) {
  const toast = use_toast();
  const name = full_name(player.first_name, player.last_name);
  return (
    <Modal open title="Edit Player Profile" on_close={on_close} size="lg" dismissible={false}>
      <PhotoField
        embedded
        name={name}
        photo_url={player.photo_url}
        on_upload={async (file) => {
          await api.upload(`/players/${player.id}/photo`, file);
          toast.success('Photo updated.');
          on_saved();
        }}
        on_remove={async () => {
          await api.del(`/players/${player.id}/photo`);
          toast.success('Photo removed.');
          on_saved();
        }}
      />
      <PlayerForm
        mode="edit"
        player={player}
        submit_label="Save Changes"
        on_cancel={on_close}
        on_submit={async (payload) => {
          await api.put(`/players/${player.id}`, payload);
          toast.success('Profile saved.');
          on_saved();
          on_close();
        }}
      />
    </Modal>
  );
}
