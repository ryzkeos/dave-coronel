export type DateParts = { year: number; month: number; day: number };

const pad = (value: number) => String(value).padStart(2, '0');

export function parse_date(value: string): DateParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const parts = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  const check = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  return check.getUTCMonth() === parts.month - 1 && check.getUTCDate() === parts.day ? parts : null;
}

export function to_date_string(parts: DateParts): string {
  return `${String(parts.year).padStart(4, '0')}-${pad(parts.month)}-${pad(parts.day)}`;
}

export function add_days(value: string, days: number): string {
  const parts = parse_date(value);
  if (!parts) return value;
  const next = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days));
  return to_date_string({ year: next.getUTCFullYear(), month: next.getUTCMonth() + 1, day: next.getUTCDate() });
}

export function add_months(value: string, months: number): string {
  const parts = parse_date(value);
  if (!parts) return value;
  const target = new Date(Date.UTC(parts.year, parts.month - 1 + months, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  return to_date_string({ year: target.getUTCFullYear(), month: target.getUTCMonth() + 1, day: Math.min(parts.day, last) });
}

export function days_in_month(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function weekday_of(year: number, month: number, day: number): number {
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function today_string(): string {
  const now = new Date();
  return to_date_string({ year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() });
}

const SHORT = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const LONG = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

export function format_date_value(value: string): string {
  const parts = parse_date(value);
  return parts ? SHORT.format(new Date(Date.UTC(parts.year, parts.month - 1, parts.day))) : '';
}

export function format_date_long(value: string): string {
  const parts = parse_date(value);
  return parts ? LONG.format(new Date(Date.UTC(parts.year, parts.month - 1, parts.day))) : '';
}

export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const WEEKDAY_SHORT = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export type TimeParts = { hour12: number; minute: number; period: 'AM' | 'PM' };

export function parse_time(value: string): TimeParts | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return { hour12: hour % 12 === 0 ? 12 : hour % 12, minute, period: hour >= 12 ? 'PM' : 'AM' };
}

export function to_time_string(parts: TimeParts): string {
  const base = parts.hour12 % 12;
  return `${pad(parts.period === 'PM' ? base + 12 : base)}:${pad(parts.minute)}`;
}

export function format_time_value(value: string): string {
  const parts = parse_time(value);
  return parts ? `${parts.hour12}:${pad(parts.minute)} ${parts.period}` : '';
}
