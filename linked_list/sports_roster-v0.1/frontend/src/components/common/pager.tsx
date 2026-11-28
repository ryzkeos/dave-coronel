'use client';

import type { ApiMeta } from '@/types/api';
import { format_number } from '@/shared/utils/format';
import { Button } from './button';
import { Row } from './row';

export function Pager({ meta, on_change }: { meta: ApiMeta; on_change: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(meta.total / meta.page_size));
  if (pages <= 1) return null;
  return (
    <Row as="nav" justify="between" className="pager" aria-label="Pagination">
      <Button icon="chevron_left" disabled={meta.page <= 1} onClick={() => on_change(meta.page - 1)} disabled_reason="You are on the first page.">Previous</Button>
      <span className="pager_status">Page {format_number(meta.page)} Of {format_number(pages)}</span>
      <Button icon="chevron_right" disabled={meta.page >= pages} onClick={() => on_change(meta.page + 1)} disabled_reason="You are on the last page.">Next</Button>
    </Row>
  );
}
