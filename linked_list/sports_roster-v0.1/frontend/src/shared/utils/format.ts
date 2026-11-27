export const EMPTY_VALUE = '-';

const date_formatter = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
const time_formatter = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });
const number_formatter = new Intl.NumberFormat('en-US');

const valid_date = (value: string | null | undefined) => {
  if (!value) return null;
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  return Number.isNaN(date.getTime()) ? null : date;
};

export const format_date = (value: string | null | undefined) => {
  const date = valid_date(value);
  return date ? date_formatter.format(date) : EMPTY_VALUE;
};

export const format_time = (value: string | null | undefined) => {
  const date = valid_date(value);
  return date ? time_formatter.format(date) : EMPTY_VALUE;
};

export const format_datetime = (value: string | null | undefined) => {
  const date = valid_date(value);
  return date ? `${date_formatter.format(date)}, ${time_formatter.format(date)}` : EMPTY_VALUE;
};

export const format_number = (value: number | null | undefined) =>
  typeof value === 'number' && Number.isFinite(value) ? number_formatter.format(value) : EMPTY_VALUE;

export const format_percent = (value: number | null | undefined) =>
  typeof value === 'number' && Number.isFinite(value) ? `${Math.round(value)}%` : EMPTY_VALUE;

export const format_unit = (value: number | null | undefined, unit: string) =>
  typeof value === 'number' && Number.isFinite(value) ? `${number_formatter.format(value)} ${unit}` : EMPTY_VALUE;

export const text_or_dash = (value: string | number | null | undefined) => {
  if (value === null || value === undefined) return EMPTY_VALUE;
  const text = String(value).trim();
  return text && text !== 'undefined' && text !== 'null' && text !== 'NaN' ? text : EMPTY_VALUE;
};

export const full_name = (first: string | null | undefined, last: string | null | undefined, middle?: string | null) =>
  [first, middle, last].filter((part) => part && part.trim()).join(' ') || EMPTY_VALUE;

export const initials_of = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
};

export const to_local_input = (iso: string | null | undefined) => {
  const date = valid_date(iso);
  if (!date) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

export const from_local_input = (value: string) => {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString();
};

export const event_day_parts = (iso: string) => {
  const date = valid_date(iso);
  if (!date) return { day: EMPTY_VALUE, month: EMPTY_VALUE };
  return { day: String(date.getDate()), month: date.toLocaleString('en-US', { month: 'short' }) };
};

export const age_from_date = (birth_date: string | null | undefined) => {
  const date = valid_date(birth_date);
  if (!date) return null;
  const now = new Date();
  let age = now.getFullYear() - date.getFullYear();
  if (now.getMonth() < date.getMonth() || (now.getMonth() === date.getMonth() && now.getDate() < date.getDate())) age -= 1;
  return age;
};
