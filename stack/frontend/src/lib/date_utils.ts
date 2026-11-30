const month_names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const month_short = month_names.map((name) => name.slice(0, 3));
export const weekday_short = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export interface DateParts {
  year: number;
  month: number;
  day: number;
}

export interface TimeParts {
  hour: number;
  minute: number;
}

const pad = (value: number) => String(value).padStart(2, '0');

export function month_name(month: number): string {
  return month_names[month - 1] ?? '';
}

export function days_in_month(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function first_weekday(year: number, month: number): number {
  return new Date(year, month - 1, 1).getDay();
}

export function parse_date(value: string): DateParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > days_in_month(year, month)) return null;
  return { year, month, day };
}

export function to_date_string(parts: DateParts): string {
  return `${String(parts.year).padStart(4, '0')}-${pad(parts.month)}-${pad(parts.day)}`;
}

export function today_parts(): DateParts {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
}

export function add_days(parts: DateParts, amount: number): DateParts {
  const next = new Date(parts.year, parts.month - 1, parts.day + amount);
  return { year: next.getFullYear(), month: next.getMonth() + 1, day: next.getDate() };
}

export function add_months(parts: DateParts, amount: number): DateParts {
  const target = new Date(parts.year, parts.month - 1 + amount, 1);
  const year = target.getFullYear();
  const month = target.getMonth() + 1;
  return { year, month, day: Math.min(parts.day, days_in_month(year, month)) };
}

export function format_date_display(value: string): string {
  const parts = parse_date(value);
  if (!parts) return '';
  return `${month_short[parts.month - 1]} ${parts.day}, ${parts.year}`;
}

export function format_date_label(parts: DateParts): string {
  const weekday = new Date(parts.year, parts.month - 1, parts.day).toLocaleDateString('en-US', { weekday: 'long' });
  return `${weekday}, ${month_names[parts.month - 1]} ${parts.day}, ${parts.year}`;
}

export function parse_time(value: string): TimeParts | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return { hour, minute };
}

export function to_time_string(parts: TimeParts): string {
  return `${pad(parts.hour)}:${pad(parts.minute)}`;
}

export function format_time_display(value: string): string {
  const parts = parse_time(value);
  if (!parts) return '';
  const hour = parts.hour % 12 === 0 ? 12 : parts.hour % 12;
  return `${hour}:${pad(parts.minute)} ${parts.hour < 12 ? 'AM' : 'PM'}`;
}

export function split_date_time(value: string): { date: string; time: string } {
  const [date = '', time = ''] = value.split('T');
  return { date, time: time.slice(0, 5) };
}

export function join_date_time(date: string, time: string): string {
  if (!date) return '';
  return `${date}T${time || '00:00'}`;
}
