'use client';

import { useRef, useState } from 'react';
import { Avatar } from './avatar';
import { Button } from './button';
import { Row } from './row';
import { format_text } from '@/shared/utils/format_text';

type Props = { name: string; photo_url: string | null; on_upload: (file: File) => Promise<void>; on_remove: () => Promise<void> };

const MAX_BYTES = 2 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export function PhotoField({ name, photo_url, on_upload, on_remove }: Props) {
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
  const extension = file_name.split('.').pop()?.toUpperCase() ?? '';
  return (
    <div className="photo_field card">
      <div className="photo_field_top">
        <Avatar name={name} src={photo_url} size="xl" />
        <dl className="photo_field_info">
          <div><dt>Status</dt><dd>{photo_url ? 'Uploaded' : 'No Photo Yet'}</dd></div>
          <div><dt>File</dt><dd title={file_name}>{photo_url ? file_name : '-'}</dd></div>
          <div><dt>Type</dt><dd>{photo_url ? extension : '-'}</dd></div>
        </dl>
      </div>
      <input ref={input} type="file" accept={TYPES.join(',')} onChange={(event) => choose(event.target.files?.[0])} />
      <Row justify="between" className="photo_field_actions">
        <Button variant="primary" icon="camera" loading={busy === 'upload'} disabled={busy !== null} onClick={() => input.current?.click()}>
          {photo_url ? 'Replace' : 'Choose Photo'}
        </Button>
        {photo_url ? <Button variant="danger" icon="trash" loading={busy === 'remove'} disabled={busy !== null} onClick={remove}>Remove</Button> : null}
      </Row>
      <p className="field_error">{error ? format_text(error) : null}</p>
    </div>
  );
}
