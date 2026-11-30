import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { api, error_message, field_errors } from '../../api/client';
import type { ListResponse } from '../../api/types';
import { use_async, use_debounced } from '../../api/use_async';
import { add_days_input, from_local_input, humanize, now_local_input, to_local_input, today_input } from '../../lib/format';
import { use_auth } from '../../state/auth';
import { use_toast } from '../../state/toast';
import { Button, IconButton } from '../ui/button';
import { Row } from '../ui/row';
import { DateField, DateTimeField } from '../ui/date_fields';
import { CheckBox, SelectField, TextAreaField, TextField } from '../ui/fields';
import { Modal, use_confirm } from '../ui/modal';
import { PickButton } from '../ui/pick_button';
import { ErrorState, Pagination, SkeletonRows } from '../ui/states';
import { DataTable, type Column } from './data_table';
import { invalidate_refs, use_ref_options, type RefKind } from './refs';

export interface FieldDef {
  name: string;
  label: string;
  kind: 'text' | 'textarea' | 'number' | 'date' | 'datetime' | 'select' | 'bool' | 'ref';
  options?: string[];
  ref?: RefKind;
  nullable?: boolean;
  step?: string;
  min?: number;
  max?: number;
  full?: boolean;
  initial?: unknown;
  hint?: string;
}

export interface FilterDef {
  param: string;
  label: string;
  options: string[];
  all_label: string;
}

interface CrudPageProps<T extends { id: number }> {
  title: string;
  noun: string;
  path: string;
  columns: Column<T>[];
  fields: FieldDef[];
  filters?: FilterDef[];
  fixed_params?: Record<string, string | number>;
  search_label?: string;
  admin_delete_only?: boolean;
  read_only?: boolean;
  link?: (row: T) => string | null;
  row_actions?: (row: T) => ReactNode;
  toolbar_extra?: ReactNode;
  on_change?: () => void;
  min_width?: string;
}

const PAGE_SIZE = 25;
type Values = Record<string, string | boolean>;

function initial_for(field: FieldDef): string | boolean {
  const given = field.initial;
  if (field.kind === 'bool') return Boolean(given);
  if (given === 'today') return today_input();
  if (given === 'now') return now_local_input();
  if (typeof given === 'string' && given.startsWith('today+')) return add_days_input(today_input(), Number(given.slice(6)));
  if (given === undefined || given === null) return field.kind === 'select' ? (field.options?.[0] ?? '') : '';
  return String(given);
}

function values_from_row(fields: FieldDef[], row: Record<string, unknown> | null): Values {
  const values: Values = {};
  for (const field of fields) {
    const raw = row?.[field.name];
    if (!row) values[field.name] = initial_for(field);
    else if (field.kind === 'bool') values[field.name] = Boolean(raw);
    else if (raw === null || raw === undefined) values[field.name] = '';
    else if (field.kind === 'datetime') values[field.name] = to_local_input(String(raw));
    else values[field.name] = String(raw);
  }
  return values;
}

function payload_from(fields: FieldDef[], values: Values): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  for (const field of fields) {
    const value = values[field.name];
    switch (field.kind) {
      case 'bool':
        body[field.name] = Boolean(value);
        break;
      case 'number':
        body[field.name] = value === '' ? (field.nullable ? null : Number.NaN) : Number(value);
        break;
      case 'ref':
        body[field.name] = value === '' ? null : Number(value);
        break;
      case 'date':
        body[field.name] = value === '' ? (field.nullable ? null : '') : value;
        break;
      case 'datetime':
        body[field.name] = from_local_input(String(value)) ?? '';
        break;
      default:
        body[field.name] = String(value).trim();
    }
  }
  return body;
}

function RefField({ field, value, error, on_change }: { field: FieldDef; value: string; error?: string; on_change: (value: string) => void }) {
  const options = use_ref_options(field.ref ?? 'people');
  return (
    <SelectField label={field.label} value={value} error={error} hint={field.hint} onChange={(event) => on_change(event.target.value)}>
      {field.nullable ? <option value="">None</option> : <option value="" disabled>Choose One</option>}
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </SelectField>
  );
}

export function CrudPage<T extends { id: number }>({
  title,
  noun,
  path,
  columns,
  fields,
  filters = [],
  fixed_params,
  search_label = 'Search',
  admin_delete_only,
  read_only,
  link,
  row_actions,
  toolbar_extra,
  on_change,
  min_width,
}: CrudPageProps<T>) {
  const { user } = use_auth();
  const toast = use_toast();
  const confirm = use_confirm();
  const [query, set_query] = useState('');
  const [filter_values, set_filter_values] = useState<Record<string, string>>({});
  const [page, set_page] = useState(1);
  const search = use_debounced(query.trim());
  const [editing, set_editing] = useState<{ row: T | null } | null>(null);

  const can_write = !read_only && user?.role !== 'viewer';
  const can_delete = can_write && (!admin_delete_only || user?.role === 'admin');

  useEffect(() => set_page(1), [search, filter_values, path]);

  const params = useMemo(() => ({ ...fixed_params, ...filter_values, q: search, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE }), [fixed_params, filter_values, search, page]);
  const list = use_async((signal) => api.get<ListResponse<T>>(path, params, signal), [path, JSON.stringify(params)]);

  const refresh = () => {
    invalidate_refs();
    list.reload();
    on_change?.();
  };

  const remove = async (row: T) => {
    const ok = await confirm({ title: `Delete This ${noun}?`, body: 'This cannot be undone. Linked records may stop it from being deleted.', confirm_label: 'Delete', danger: true });
    if (!ok) return;
    try {
      await api.del(`${path}/${row.id}`);
      toast.success(`${noun} Deleted`);
      refresh();
    } catch (error) {
      toast.error(error_message(error));
    }
  };

  const table_columns: Column<T>[] = columns.map((column, index) =>
    index === 0 && link
      ? {
          ...column,
          render: (row) => {
            const to = link(row);
            const text = column.render ? column.render(row) : String((row as Record<string, unknown>)[column.key] ?? '');
            return to ? <Link to={to}>{text}</Link> : text;
          },
          plain: true,
        }
      : column,
  );
  if (can_write || row_actions) {
    table_columns.push({
      key: 'actions',
      header: 'Actions',
      align: 'actions',
      render: (row) => (
        <Row justify="center" as="span">
          {row_actions?.(row)}
          {can_write ? <IconButton icon="edit" label={`Edit ${noun}`} onClick={() => set_editing({ row })} /> : null}
          {can_delete ? <IconButton icon="trash" label={`Delete ${noun}`} onClick={() => remove(row)} /> : null}
        </Row>
      ),
    });
  }

  return (
    <section className="stack">
      <div className="page_head">
        <h2>{title}</h2>
        <Row justify="between" className="page_actions">
          {toolbar_extra}
          {can_write ? (
            <Button variant="primary" icon="plus" onClick={() => set_editing({ row: null })}>
              Add {noun}
            </Button>
          ) : null}
        </Row>
      </div>
      <div className="toolbar">
        <TextField label={search_label} value={query} onChange={(event) => set_query(event.target.value)} field_class="toolbar_search" />
        {filters.map((filter) => (
          <PickButton
            compact
            key={filter.param}
            label={filter.label}
            value={filter_values[filter.param] ?? ''}
            options={[{ value: '', label: filter.all_label }, ...filter.options.map((option) => ({ value: option, label: humanize(option) }))]}
            on_change={(value) => set_filter_values((current) => ({ ...current, [filter.param]: value }))}
          />
        ))}
      </div>
      {list.loading && !list.data ? (
        <SkeletonRows />
      ) : list.error && !list.data ? (
        <ErrorState error={list.error} on_retry={list.reload} />
      ) : list.data ? (
        <>
          <DataTable rows={list.data.items} columns={table_columns} row_key={(row) => row.id} empty_title={`No ${noun} Found`} empty_body={search || Object.values(filter_values).some(Boolean) ? 'Try a different search or filter.' : `Add the first ${noun.toLowerCase()} to get started.`} min_width={min_width} />
          <Pagination page={page} page_size={PAGE_SIZE} total={list.data.total} on_page={set_page} />
        </>
      ) : null}
      {editing ? <RecordForm noun={noun} path={path} fields={fields} row={editing.row} fixed={fixed_params} on_close={() => set_editing(null)} on_saved={() => { set_editing(null); refresh(); }} /> : null}
    </section>
  );
}

interface RecordFormProps<T> {
  noun: string;
  path: string;
  fields: FieldDef[];
  row: T | null;
  fixed?: Record<string, string | number>;
  on_close: () => void;
  on_saved: () => void;
}

export function RecordForm<T extends { id: number }>({ noun, path, fields, row, on_close, on_saved }: RecordFormProps<T>) {
  const toast = use_toast();
  const [values, set_values] = useState<Values>(() => values_from_row(fields, row as Record<string, unknown> | null));
  const [errors, set_errors] = useState<Record<string, string>>({});
  const [form_error, set_form_error] = useState('');
  const [saving, set_saving] = useState(false);

  const set = (name: string, value: string | boolean) => set_values((current) => ({ ...current, [name]: value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const missing: Record<string, string> = {};
    for (const field of fields) if (field.kind === 'ref' && !field.nullable && values[field.name] === '') missing[field.name] = 'Choose One.';
    if (Object.keys(missing).length > 0) {
      set_errors(missing);
      set_form_error('Check the highlighted fields.');
      return;
    }
    set_saving(true);
    set_errors({});
    set_form_error('');
    try {
      const body = payload_from(fields, values);
      if (row) await api.patch(`${path}/${row.id}`, body);
      else await api.post(path, body);
      toast.success(`${noun} Saved`);
      on_saved();
    } catch (error) {
      const found = field_errors(error);
      set_errors(found);
      set_form_error(Object.keys(found).length ? 'Check the highlighted fields.' : error_message(error));
    } finally {
      set_saving(false);
    }
  };

  const form_id = `form_${noun.replace(/\W/g, '_').toLowerCase()}`;
  return (
    <Modal
      open
      wide
      title={row ? `Edit ${noun}` : `Add ${noun}`}
      on_close={on_close}
      footer={
        <>
          <Button onClick={on_close}>Cancel</Button>
          <Button variant="primary" type="submit" form={form_id} loading={saving}>
            Save
          </Button>
        </>
      }
    >
      <form id={form_id} className="form_grid" onSubmit={submit} noValidate>
        {form_error ? (
          <p className="form_error form_full" role="alert">
            {form_error}
          </p>
        ) : null}
        {fields.map((field) => {
          const value = values[field.name];
          const error = errors[field.name];
          const wrap = field.full || field.kind === 'textarea' || field.kind === 'datetime' ? 'form_full' : '';
          return (
            <div key={field.name} className={wrap}>
              {field.kind === 'bool' ? (
                <CheckBox label={field.label} checked={Boolean(value)} onChange={(event) => set(field.name, event.target.checked)} />
              ) : field.kind === 'textarea' ? (
                <TextAreaField label={field.label} value={String(value)} error={error} hint={field.hint} rows={3} onChange={(event) => set(field.name, event.target.value)} />
              ) : field.kind === 'select' ? (
                <SelectField label={field.label} value={String(value)} error={error} hint={field.hint} onChange={(event) => set(field.name, event.target.value)}>
                  {(field.options ?? []).map((option) => (
                    <option key={option} value={option}>
                      {humanize(option)}
                    </option>
                  ))}
                </SelectField>
              ) : field.kind === 'ref' ? (
                <RefField field={field} value={String(value)} error={error} on_change={(next) => set(field.name, next)} />
              ) : field.kind === 'date' ? (
                <DateField label={field.label} value={String(value)} error={error} hint={field.hint} clearable={field.nullable} on_change={(next) => set(field.name, next)} />
              ) : field.kind === 'datetime' ? (
                <DateTimeField label={field.label} value={String(value)} error={error} hint={field.hint} on_change={(next) => set(field.name, next)} />
              ) : (
                <TextField
                  label={field.label}
                  type={field.kind === 'number' ? 'number' : 'text'}
                  inputMode={field.kind === 'number' ? 'decimal' : undefined}
                  step={field.step}
                  min={field.min}
                  max={field.max}
                  value={String(value)}
                  error={error}
                  hint={field.hint}
                  onChange={(event) => set(field.name, event.target.value)}
                />
              )}
            </div>
          );
        })}
      </form>
    </Modal>
  );
}
