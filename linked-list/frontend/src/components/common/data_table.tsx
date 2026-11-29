import type { ReactNode } from 'react';
import { format_text } from '@/shared/utils/format_text';
import { TableWrapper } from './table_wrapper';

export type Column<T> = {
  key: string;
  header: string;
  align?: 'left' | 'center';
  max_width?: string;
  actions?: boolean;
  render: (row: T) => ReactNode;
  title?: (row: T) => string;
};

type Props<T> = { columns: Column<T>[]; rows: T[]; row_key: (row: T) => string | number; label: string; min_width?: string; active_key?: string | number | null };

export function DataTable<T>({ columns, rows, row_key, label, min_width, active_key = null }: Props<T>) {
  const align_of = (column: Column<T>, index: number) => column.align ?? (index === 0 ? 'left' : 'center');
  return (
    <TableWrapper label={label} min_width={min_width}>
      <table className="data_table">
        <thead>
          <tr>
            {columns.map((column, index) => (
              <th key={column.key} scope="col" data-align={align_of(column, index)} style={{ maxWidth: column.max_width }}>
                {format_text(column.header)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row_key(row)} data-active={active_key !== null && row_key(row) === active_key}>
              {columns.map((column, index) => (
                <td key={column.key} data-align={align_of(column, index)} style={{ maxWidth: column.max_width }}>
                  <div className={`cell${column.actions ? ' cell_actions' : ''}`} title={column.title?.(row)}>{column.render(row)}</div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </TableWrapper>
  );
}
