import type { ReactNode } from 'react';
import { NONE } from '../../lib/format';
import { Marquee } from '../ui/marquee';
import { EmptyState } from '../ui/states';
import type { IconName } from '../ui/icon';

export interface Column<T> {
  key: string;
  header: string;
  align?: 'left' | 'center' | 'actions';
  plain?: boolean;
  render?: (row: T) => ReactNode;
}

interface DataTableProps<T> {
  rows: T[];
  columns: Column<T>[];
  row_key: (row: T) => string | number;
  empty_title?: string;
  empty_body?: string;
  empty_icon?: IconName;
  min_width?: string;
}

const align_class = (align?: string) => (align === 'left' ? 'col_left' : align === 'center' ? 'col_center' : align === 'actions' ? 'col_actions' : '');

function cell_value<T>(column: Column<T>, row: T): ReactNode {
  const raw = column.render ? column.render(row) : (row as Record<string, unknown>)[column.key];
  if (raw === null || raw === undefined || raw === '') return NONE;
  if (typeof raw === 'string' && !column.plain) {
    return (
      <div className="cell_truncate">
        <Marquee title={raw}>{raw}</Marquee>
      </div>
    );
  }
  return raw as ReactNode;
}

export function DataTable<T>({ rows, columns, row_key, empty_title = 'Nothing Here Yet', empty_body, empty_icon = 'list', min_width }: DataTableProps<T>) {
  if (rows.length === 0) return <EmptyState icon={empty_icon} title={empty_title} body={empty_body} />;
  return (
    <div className="table_wrap">
      <table className="table" style={min_width ? { minWidth: min_width } : undefined}>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} scope="col" className={align_class(column.align)}>
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row_key(row)}>
              {columns.map((column) => (
                <td key={column.key} className={align_class(column.align)}>
                  {cell_value(column, row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
