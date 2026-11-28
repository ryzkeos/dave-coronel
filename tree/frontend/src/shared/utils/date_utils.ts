export interface DateParts {
  year: number;
  month: number;
  day: number;
}

export interface TimeParts {
  hour: number;
  minute: number;
}

const pad = (value: number, size = 2) => String(value).padStart(size, "0");

export const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

export const MONTH_NAMES = Array.from({ length: 12 }, (_, index) =>
  new Intl.DateTimeFormat("en-US", { month: "long" }).format(new Date(2000, index, 1)),
);

export function parse_date_value(value: string): DateParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return { year, month, day };
}

export function to_date_value(parts: DateParts): string {
  return `${pad(parts.year, 4)}-${pad(parts.month)}-${pad(parts.day)}`;
}

export function days_in_month(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function first_weekday(year: number, month: number): number {
  return new Date(year, month - 1, 1).getDay();
}

export function shift_date(parts: DateParts, days: number): DateParts {
  const date = new Date(parts.year, parts.month - 1, parts.day + days);
  return { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() };
}

export function shift_month(parts: DateParts, months: number): DateParts {
  const target = new Date(parts.year, parts.month - 1 + months, 1);
  const year = target.getFullYear();
  const month = target.getMonth() + 1;
  return { year, month, day: Math.min(parts.day, days_in_month(year, month)) };
}

export function today_parts(): DateParts {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
}

export function format_date_value(value: string): string {
  const parts = parse_date_value(value);
  if (!parts) return "";
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(new Date(parts.year, parts.month - 1, parts.day));
}

export function full_date_label(parts: DateParts): string {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "full" }).format(new Date(parts.year, parts.month - 1, parts.day));
}

export function parse_time_value(value: string): TimeParts | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return { hour, minute };
}

export function to_time_value(hour: number, minute: number): string {
  return `${pad(hour)}:${pad(minute)}`;
}

export type Period = "AM" | "PM";

export function to_12h(hour: number): { hour12: number; period: Period } {
  return { hour12: hour % 12 === 0 ? 12 : hour % 12, period: hour >= 12 ? "PM" : "AM" };
}

export function to_24h(hour12: number, period: Period): number {
  return (hour12 % 12) + (period === "PM" ? 12 : 0);
}

export function format_time_value(value: string): string {
  const parts = parse_time_value(value);
  if (!parts) return "";
  const { hour12, period } = to_12h(parts.hour);
  return `${hour12}:${pad(parts.minute)} ${period}`;
}

export function split_datetime(value: string): { date: string; time: string } {
  const [date = "", time = ""] = value.split("T");
  return { date: parse_date_value(date) ? date : "", time: parse_time_value(time) ? time : "" };
}

export function join_datetime(date: string, time: string): string {
  return `${date}T${time}`;
}
