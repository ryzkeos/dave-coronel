const TIME_ZONE = 'Asia/Manila';

const date_formatter = new Intl.DateTimeFormat('en-PH', { timeZone: TIME_ZONE, month: 'short', day: 'numeric', year: 'numeric' });
const short_formatter = new Intl.DateTimeFormat('en-PH', { timeZone: TIME_ZONE, month: 'short', day: 'numeric' });
const time_formatter = new Intl.DateTimeFormat('en-PH', { timeZone: TIME_ZONE, hour: 'numeric', minute: '2-digit' });
const full_formatter = new Intl.DateTimeFormat('en-PH', { timeZone: TIME_ZONE, month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });

export const NONE = 'Not Set';

const as_date = (value: string) => (/^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00+08:00`) : new Date(value));

export function format_date(value: string | null | undefined): string {
  return value ? date_formatter.format(as_date(value)) : NONE;
}

export function format_short_date(value: string | null | undefined): string {
  return value ? short_formatter.format(as_date(value)) : NONE;
}

export function format_time(value: string | null | undefined): string {
  return value ? time_formatter.format(new Date(value)) : NONE;
}

export function format_datetime(value: string | null | undefined): string {
  return value ? full_formatter.format(new Date(value)) : NONE;
}

export function format_percent(value: number | null | undefined, digits = 0): string {
  return value === null || value === undefined || !Number.isFinite(value) ? NONE : `${(value * 100).toFixed(digits)}%`;
}

export function format_number(value: number | null | undefined, digits = 0): string {
  return value === null || value === undefined || !Number.isFinite(value) ? NONE : value.toLocaleString('en-PH', { maximumFractionDigits: digits, minimumFractionDigits: digits });
}

export function format_minutes(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined) return NONE;
  if (minutes < 60) return `${Math.round(minutes)} min`;
  const hours = Math.floor(minutes / 60);
  const rest = Math.round(minutes % 60);
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

export function format_relative(iso: string): string {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return 'Just Now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return format_short_date(iso);
}

export function humanize(value: string | null | undefined): string {
  if (!value) return NONE;
  return value.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function to_local_input(iso: string | null | undefined): string {
  if (!iso) return '';
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso));
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? '00';
  return `${pick('year')}-${pick('month')}-${pick('day')}T${pick('hour')}:${pick('minute')}`;
}

export function from_local_input(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(`${value}:00+08:00`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function today_input(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(new Date());
}

export function now_local_input(): string {
  return to_local_input(new Date().toISOString());
}

export function add_days_input(ymd: string, days: number): string {
  const date = new Date(`${ymd}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function age_from(birth_date: string): number {
  return Math.floor((Date.now() - new Date(`${birth_date}T00:00:00Z`).getTime()) / (365.25 * 24 * 3600 * 1000));
}
