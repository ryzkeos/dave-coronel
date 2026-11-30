import { API_ORIGIN, API_URL } from '@/config/env';
import type { Paged } from '@/types/api';

export class ApiRequestError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

const FALLBACK_MESSAGES: Record<number, string> = {
  400: 'The request could not be read. Check the details and try again.',
  401: 'Your session has ended. Sign in to continue.',
  403: 'You do not have access to this action.',
  404: 'We could not find what you asked for.',
  409: 'This change conflicts with existing data.',
  413: 'The file is too large.',
  422: 'Check the highlighted fields.',
  429: 'Too many requests. Wait a moment and try again.',
};

let unauthorized_handler: (() => void) | null = null;
export const on_unauthorized = (handler: (() => void) | null) => {
  unauthorized_handler = handler;
};

type Options = { body?: unknown; signal?: AbortSignal; raw?: { body: Blob; type: string } };

const request = async (method: string, path: string, options: Options = {}): Promise<{ data: any; meta?: any }> => {
  const headers: Record<string, string> = {};
  let body: BodyInit | undefined;
  if (options.raw) {
    headers['Content-Type'] = options.raw.type;
    body = options.raw.body;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { method, headers, body, credentials: 'include', signal: options.signal });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiRequestError(0, 'network_error', 'Cannot reach the server. Check your connection and try again.');
  }
  if (response.status === 204) return { data: undefined };
  let payload: any = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  if (!response.ok) {
    const info = payload?.error;
    const message = typeof info?.message === 'string' ? info.message : (FALLBACK_MESSAGES[response.status] ?? 'Something went wrong. Please try again.');
    if (response.status === 401 && info?.code === 'unauthorized') unauthorized_handler?.();
    throw new ApiRequestError(response.status, info?.code ?? 'error', message, info?.fields ?? {});
  }
  return { data: payload?.data, meta: payload?.meta };
};

const query_string = (params?: Record<string, string | number | boolean | null | undefined>) => {
  if (!params) return '';
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== null && value !== undefined && value !== '') search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
};

export const api = {
  get: async <T>(path: string, params?: Record<string, string | number | boolean | null | undefined>, signal?: AbortSignal) =>
    (await request('GET', `${path}${query_string(params)}`, { signal })).data as T,
  page: async <T>(path: string, params?: Record<string, string | number | boolean | null | undefined>, signal?: AbortSignal) => {
    const result = await request('GET', `${path}${query_string(params)}`, { signal });
    return { data: result.data, meta: result.meta } as Paged<T>;
  },
  post: async <T>(path: string, body?: unknown) => (await request('POST', path, { body: body ?? {} })).data as T,
  put: async <T>(path: string, body?: unknown) => (await request('PUT', path, { body: body ?? {} })).data as T,
  del: async (path: string) => {
    await request('DELETE', path);
  },
  upload: async <T>(path: string, file: Blob) => (await request('POST', path, { raw: { body: file, type: file.type } })).data as T,
};

export const asset_url = (path: string | null | undefined) => (path ? `${API_ORIGIN}${path}` : null);
