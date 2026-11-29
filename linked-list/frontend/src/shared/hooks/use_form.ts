'use client';

import { useCallback, useRef, useState } from 'react';
import { ApiRequestError } from '@/services/api';

export type FormValues = Record<string, string | boolean>;

export function use_form<V extends FormValues>(initial: V) {
  const [values, set_values] = useState<V>(initial);
  const [errors, set_errors] = useState<Record<string, string>>({});
  const [submitting, set_submitting] = useState(false);
  const [form_error, set_form_error] = useState<string | null>(null);
  const busy = useRef(false);

  const set = useCallback((key: keyof V & string, value: string | boolean) => {
    set_values((previous) => ({ ...previous, [key]: value }));
    set_errors((previous) => {
      if (!previous[key]) return previous;
      const next = { ...previous };
      delete next[key];
      return next;
    });
  }, []);

  const set_field_error = useCallback((key: string, message: string) => {
    set_errors((previous) => ({ ...previous, [key]: message }));
  }, []);

  const submit = useCallback(async (action: (values: V) => Promise<void>, current: V) => {
    if (busy.current) return false;
    busy.current = true;
    set_submitting(true);
    set_form_error(null);
    try {
      await action(current);
      return true;
    } catch (error) {
      if (error instanceof ApiRequestError) {
        set_errors(error.fields);
        set_form_error(Object.keys(error.fields).length ? null : error.message);
      } else {
        set_form_error('Something went wrong. Please try again.');
      }
      return false;
    } finally {
      busy.current = false;
      set_submitting(false);
    }
  }, []);

  return { values, set, set_values, errors, set_errors, set_field_error, submitting, submit, form_error, set_form_error };
}
