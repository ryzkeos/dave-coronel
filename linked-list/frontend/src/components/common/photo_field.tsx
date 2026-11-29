'use client';

import { useRef, useState } from 'react';
import { Avatar } from './avatar';
import { Button } from './button';
import { Marquee } from './marquee';
import { Row } from './row';
import { format_text } from '@/shared/utils/format_text';

type Props = { name: string; photo_url: string | null; on_upload: (file: File) => Promise<void>; on_remove: () => Promise<void>; embedded?: boolean };

const MAX_BYTES = 2 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export function PhotoField({ name, photo_url, on_upload, on_remove, embedded = false }: Props) {
  const [drag, set_drag] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const [busy, set_busy] = useState<'upload' | 'remove' | null>(null);
  const [error, set_error] = useState<string | null>(null);

  const choose = async (file: File | undefined) => {
    if (!file) return;
    if (!TYPES.includes(file.type)) return set_error('Use a JPEG, PNG or WebP image.');
    if (file.size > MAX_BYTES) return set_error('Image must be 2 MB or smaller.');
    set_error(null);
    set_busy('upload');
    try {
      await on_upload(file);
    } catch (failure) {
      set_error(failure instanceof Error ? failure.message : 'Could not upload the photo.');
    } finally {
      set_busy(null);
      if (input.current) input.current.value = '';
    }
  };

  const remove = async () => {
    set_error(null);
    set_busy('remove');
    try {
      await on_remove();
    } catch (failure) {
      set_error(failure instanceof Error ? failure.message : 'Could not remove the photo.');
    } finally {
      set_busy(null);
    }
  };

  const file_name = photo_url ? (photo_url.split('/').pop() ?? '') : '';
  const drop = (event: React.DragEvent) => {
    event.preventDefault();
    set_drag(false);
    if (busy === null) choose(event.dataTransfer.files?.[0]);
  };
  return (
    <div className={`photo_field${embedded ? '' : ' card'}`}>
      <div
        className="photo_drop"
        data-drag={drag}
        data-busy={busy !== null}
        onClick={() => input.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          set_drag(true);
        }}
        onDragLeave={() => set_drag(false)}
        onDrop={drop}
      >
        <Avatar name={name} src={photo_url} size="xl" />
        <div className="photo_drop_text">
          <span className="photo_drop_title">{photo_url ? 'Change Your Photo' : 'Add Your Photo'}</span>
          <span className="photo_drop_hint"><Marquee>Drag And Drop Or Click To Upload</Marquee></span>
          <span className="photo_drop_hint"><Marquee>JPEG, PNG Or WebP, 2 MB Max</Marquee></span>
          {photo_url ? <span className="photo_drop_file"><Marquee>{file_name}</Marquee></span> : null}
        </div>
      </div>
      <input ref={input} type="file" accept={TYPES.join(',')} tabIndex={-1} onChange={(event) => choose(event.target.files?.[0])} />
      <Row justify="evenly" className="photo_field_actions">
        <Button variant="primary" icon="camera" loading={busy === 'upload'} disabled={busy !== null} onClick={() => input.current?.click()}>
          {photo_url ? 'Replace Photo' : 'Choose Photo'}
        </Button>
        {photo_url ? <Button variant="danger" icon="trash" loading={busy === 'remove'} disabled={busy !== null} onClick={remove}>Remove</Button> : null}
      </Row>
      <p className="field_error" role="alert">{error ? format_text(error) : null}</p>
    </div>
  );
}
