export const EMPTY_VALUE = '—';

export function show(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return EMPTY_VALUE;
  return String(value);
}

export function plural(count: number, noun: string): string {
  return `${count} ${count === 1 ? noun : `${noun}s`}`;
}

export function parse_whole_number(text: string, label: string): number | null {
  const value = text.trim();
  if (!value) return null;
  if (!/^\d{1,4}$/.test(value)) throw new Error(`${label} must be a whole number`);
  return Number(value);
}

export function ordinal(value: number): string {
  const rest = value % 100;
  if (rest >= 11 && rest <= 13) return `${value}th`;
  const suffix = { 1: 'st', 2: 'nd', 3: 'rd' }[value % 10] ?? 'th';
  return `${value}${suffix}`;
}

export function year_label(level: number): string {
  return `${ordinal(level)} Year`;
}

export function term_label(term: number): string {
  return term === 3 ? 'Midyear' : `${ordinal(term)} Semester`;
}

export function format_units(units: number): string {
  return Number.isInteger(units) ? String(units) : units.toFixed(1);
}
