import { config } from '../config.js';

export const DAY_MS = 24 * 60 * 60 * 1000;
export const MINUTE_MS = 60 * 1000;
export const HOUR_MS = 60 * MINUTE_MS;

export function local_date_string(at: Date, timezone = config.timezone): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(at);
}

export function today_string(): string {
  return local_date_string(new Date());
}

export function add_days(ymd: string, days: number): string {
  const date = new Date(`${ymd}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function days_between(from_ymd: string, to_ymd: string): number {
  return Math.round((Date.parse(`${to_ymd}T00:00:00Z`) - Date.parse(`${from_ymd}T00:00:00Z`)) / DAY_MS);
}

export function date_of(iso: string): string {
  return local_date_string(new Date(iso));
}

export function day_start_ms(ymd: string): number {
  return Date.parse(`${ymd}T00:00:00Z`) - 8 * HOUR_MS;
}
