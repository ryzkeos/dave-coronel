// plain calendar dates ("2099-03-01") are handled as numbers in utc, so no time zone can shift a day.

export interface CalendarDate {
  year: number;
  month: number; // 1 to 12
  day: number;
}

export function parse_iso_date(value: string | undefined): CalendarDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? "");
  if (!match) return null;
  const date = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  const check = new Date(Date.UTC(date.year, date.month - 1, date.day));
  return check.getUTCFullYear() === date.year && check.getUTCMonth() === date.month - 1 && check.getUTCDate() === date.day ? date : null;
}

export function to_iso_date(date: CalendarDate): string {
  return `${String(date.year).padStart(4, "0")}-${String(date.month).padStart(2, "0")}-${String(date.day).padStart(2, "0")}`;
}

export function add_days(date: CalendarDate, days: number): CalendarDate {
  const moved = new Date(Date.UTC(date.year, date.month - 1, date.day + days));
  return { year: moved.getUTCFullYear(), month: moved.getUTCMonth() + 1, day: moved.getUTCDate() };
}

/** moves by whole months and keeps the day when the month is long enough, else the last day. */
export function add_months(date: CalendarDate, months: number): CalendarDate {
  const first = new Date(Date.UTC(date.year, date.month - 1 + months, 1));
  const last_day = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return { year: first.getUTCFullYear(), month: first.getUTCMonth() + 1, day: Math.min(date.day, last_day) };
}

export function days_in_month(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** 0 for monday to 6 for sunday */
export function weekday_of(date: CalendarDate): number {
  return (new Date(Date.UTC(date.year, date.month - 1, date.day)).getUTCDay() + 6) % 7;
}

export function today_iso(): string {
  const now = new Date();
  return to_iso_date({ year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() });
}

export function format_calendar_date(value: string): string {
  const date = parse_iso_date(value);
  if (!date) return "";
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(Date.UTC(date.year, date.month - 1, date.day)));
}

export const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const WEEKDAY_SHORT = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

export const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** "Thursday, 26 November 2026" */
export function format_long_date(value: string): string {
  const date = parse_iso_date(value);
  if (!date) return "";
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "full", timeZone: "UTC" }).format(new Date(Date.UTC(date.year, date.month - 1, date.day)));
}

/** "Fri, 27 Nov 2026". short enough for a heading on a phone. */
export function format_short_date(value: string): string {
  const date = parse_iso_date(value);
  if (!date) return "";
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(date.year, date.month - 1, date.day)));
}

/** "09:30" becomes "9:30 AM". an all day task (null) shows "All Day". */
export function format_clock(time: string | null | undefined): string {
  if (!time) return "All Day";
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  const suffix = hours >= 12 ? "PM" : "AM";
  return `${hours % 12 === 0 ? 12 : hours % 12}:${String(minutes).padStart(2, "0")} ${suffix}`;
}

export interface MonthView {
  year: number;
  month: number;
}

/**
 * every date shown for a month, in whole weeks, so the grid has no gaps: always 6 weeks (42 days).
 * a week starts on monday or sunday.
 */
export function month_grid(view: MonthView, week_start: "monday" | "sunday"): CalendarDate[] {
  const first = { year: view.year, month: view.month, day: 1 };
  const shift = week_start === "sunday" ? (weekday_of(first) + 1) % 7 : weekday_of(first);
  const start = add_days(first, -shift);
  return Array.from({ length: 42 }, (_, index) => add_days(start, index));
}

/** the weekday labels in the order the grid shows them. */
export function weekday_labels(week_start: "monday" | "sunday"): string[] {
  return week_start === "sunday" ? [WEEKDAY_LABELS[6]!, ...WEEKDAY_LABELS.slice(0, 6)] : WEEKDAY_LABELS;
}
