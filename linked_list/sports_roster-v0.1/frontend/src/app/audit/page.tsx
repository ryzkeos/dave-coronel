'use client';

import { useState } from 'react';
import { RoleGate } from '@/components/auth/role_gate';
import { AsyncView } from '@/components/common/async_view';
import { DataTable, type Column } from '@/components/common/data_table';
import { EmptyState } from '@/components/common/empty_state';
import { PageHead } from '@/components/common/page_head';
import { Pager } from '@/components/common/pager';
import { SelectField } from '@/components/common/select_field';
import { SkeletonRows } from '@/components/common/skeleton';
import { Tag } from '@/components/common/tag';
import { PAGE_SIZE } from '@/config/env';
import { api } from '@/services/api';
import { use_async } from '@/shared/hooks/use_async';
import { format_datetime, text_or_dash } from '@/shared/utils/format';
import { label_of } from '@/shared/utils/format_text';
import type { AuditRow, Paged } from '@/types/api';

const ENTITIES = ['user', 'sport', 'position', 'team', 'player', 'application', 'roster_entry', 'event'].map((value) => ({ value, label: label_of(value) }));

const detail_text = (detail: string | null) => {
  if (!detail) return '-';
  try {
    const parsed = JSON.parse(detail) as Record<string, unknown>;
    return Object.entries(parsed).map(([key, value]) => `${key.replace(/_/g, ' ')}: ${typeof value === 'object' ? JSON.stringify(value) : String(value)}`).join(', ') || '-';
  } catch {
    return text_or_dash(detail);
  }
};

const columns: Column<AuditRow>[] = [
  { key: 'time', header: 'When', render: (row) => format_datetime(row.created_at) },
  { key: 'actor', header: 'Who', align: 'left', max_width: '14rem', title: (row) => row.actor_name ?? '', render: (row) => <span className="truncate">{text_or_dash(row.actor_name)}</span> },
  { key: 'action', header: 'Action', render: (row) => <Tag tone="accent">{row.action.replace(/_/g, ' ')}</Tag> },
  { key: 'entity', header: 'Record', render: (row) => `${label_of(row.entity)}${row.entity_id ? ` #${row.entity_id}` : ''}` },
  { key: 'detail', header: 'Details', align: 'left', max_width: '26rem', title: (row) => detail_text(row.detail), render: (row) => <span className="truncate">{detail_text(row.detail)}</span> },
];

export default function AuditPage() {
  const [entity, set_entity] = useState('');
  const [page, set_page] = useState(1);
  const state = use_async((signal) => api.page<AuditRow>('/audit', { entity, page, page_size: PAGE_SIZE }, signal), [entity, page]);
  return (
    <RoleGate roles={['admin']}>
      <PageHead title="Audit Log" subtitle="Who changed what, and when." />
      <SelectField label="Record Type" value={entity} on_change={(value) => { set_entity(value); set_page(1); }} options={ENTITIES} empty_label="All Records" plain />
      <AsyncView state={state} skeleton={<SkeletonRows rows={8} />} is_empty={(result: Paged<AuditRow>) => result.data.length === 0} empty={<EmptyState icon="list" title="No Activity Yet" body="Changes will be recorded here." />}>
        {(result) => (
          <>
            <DataTable columns={columns} rows={result.data} row_key={(row) => row.id} label="Audit log" min_width="58rem" />
            <Pager meta={result.meta} on_change={set_page} />
          </>
        )}
      </AsyncView>
    </RoleGate>
  );
}
