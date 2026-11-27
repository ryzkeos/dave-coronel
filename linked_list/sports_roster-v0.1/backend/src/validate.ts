import { Row } from './db';
import { invalid } from './errors';

export type Spec = {
  key: string;
  label: string;
  type: 'text' | 'date' | 'int' | 'enum' | 'phone' | 'email' | 'datetime';
  required?: boolean;
  max?: number;
  min?: number;
  values?: string[];
};

const email_pattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const phone_pattern = /^\+?[0-9][0-9\s\-()]{6,19}$/;

const real_date = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

export const parse = (body: Row, specs: Spec[], partial = false): Row => {
  const out: Row = {};
  const fields: Record<string, string> = {};
  for (const spec of specs) {
    const present = Object.prototype.hasOwnProperty.call(body, spec.key);
    if (partial && !present) continue;
    let value = body[spec.key];
    if (typeof value === 'string') value = value.trim();
    if (value === '' || value === undefined || value === null) {
      if (spec.required) fields[spec.key] = `${spec.label} is required.`;
      else out[spec.key] = null;
      continue;
    }
    switch (spec.type) {
      case 'text':
        if (typeof value !== 'string') fields[spec.key] = `${spec.label} must be text.`;
        else if (value.length > (spec.max ?? 200)) fields[spec.key] = `${spec.label} must be ${spec.max ?? 200} characters or fewer.`;
        else if (spec.min && value.length < spec.min) fields[spec.key] = `${spec.label} must be at least ${spec.min} characters.`;
        else out[spec.key] = value;
        break;
      case 'email':
        if (typeof value !== 'string' || !email_pattern.test(value) || value.length > 254) fields[spec.key] = `Enter a valid ${spec.label}.`;
        else out[spec.key] = value.toLowerCase();
        break;
      case 'phone':
        if (typeof value !== 'string' || !phone_pattern.test(value)) fields[spec.key] = `Enter a valid ${spec.label}.`;
        else out[spec.key] = value;
        break;
      case 'date':
        if (typeof value !== 'string' || !real_date(value)) fields[spec.key] = `Enter a valid ${spec.label}.`;
        else out[spec.key] = value;
        break;
      case 'datetime': {
        const date = typeof value === 'string' ? new Date(value) : new Date(NaN);
        if (Number.isNaN(date.getTime())) fields[spec.key] = `Enter a valid ${spec.label}.`;
        else out[spec.key] = date.toISOString();
        break;
      }
      case 'int': {
        const number = typeof value === 'number' ? value : typeof value === 'string' && /^-?\d+$/.test(value) ? Number(value) : NaN;
        if (!Number.isInteger(number)) fields[spec.key] = `${spec.label} must be a whole number.`;
        else if (spec.min !== undefined && number < spec.min) fields[spec.key] = `${spec.label} must be ${spec.min} or more.`;
        else if (spec.max !== undefined && number > spec.max) fields[spec.key] = `${spec.label} must be ${spec.max} or less.`;
        else out[spec.key] = number;
        break;
      }
      case 'enum':
        if (typeof value !== 'string' || !spec.values?.includes(value)) fields[spec.key] = `Choose a valid ${spec.label}.`;
        else out[spec.key] = value;
        break;
    }
  }
  if (Object.keys(fields).length) throw invalid('Check the highlighted fields.', fields);
  return out;
};

export const check_password = (value: unknown, key = 'password') => {
  if (typeof value !== 'string' || value.length < 8 || value.length > 100 || !/[A-Za-z]/.test(value) || !/\d/.test(value)) {
    throw invalid('Check the highlighted fields.', { [key]: 'Password must be 8 to 100 characters with a letter and a number.' });
  }
  return value;
};

export const to_id = (value: unknown, label: string): number => {
  const number = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  if (typeof number !== 'number' || !Number.isInteger(number) || number < 1) {
    throw invalid('Check the highlighted fields.', { [label]: `Choose a valid ${label.replace(/_/g, ' ')}.` });
  }
  return number;
};
