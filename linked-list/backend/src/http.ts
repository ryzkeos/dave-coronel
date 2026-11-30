import http from 'node:http';
import { ApiError, not_found } from './errors';
import { config } from './config';

export type Role = 'admin' | 'coach' | 'player' | 'viewer';
export type User = { id: number; email: string; display_name: string; role: Role; is_active: boolean };

export type Ctx = {
  req: http.IncomingMessage;
  res: http.ServerResponse;
  params: Record<string, string>;
  query: URLSearchParams;
  body: any;
  raw: Buffer | null;
  user: User | null;
  secure: boolean;
};

export class Reply {
  constructor(
    public status: number,
    public data: unknown,
    public meta?: unknown,
    public headers: Record<string, string | string[]> = {},
  ) {}
}

export const created = (data: unknown) => new Reply(201, data);
export const page_reply = (data: unknown, meta: unknown) => new Reply(200, data, meta);

type Access = 'public' | 'any' | Role[];
type Handler = (ctx: Ctx) => unknown | Promise<unknown>;
type Route = { method: string; pattern: RegExp; keys: string[]; access: Access; raw: boolean; handler: Handler };

const routes: Route[] = [];

export const route = (method: string, path: string, access: Access, handler: Handler, raw = false) => {
  const keys: string[] = [];
  const source = path.replace(/:([a-z_]+)/g, (_, key) => {
    keys.push(key);
    return '([^/]+)';
  });
  routes.push({ method, pattern: new RegExp(`^${source}$`), keys, access, raw, handler });
};

let resolve_user: (req: http.IncomingMessage) => User | null = () => null;
export const set_user_resolver = (fn: typeof resolve_user) => {
  resolve_user = fn;
};

const apply_cors = (req: http.IncomingMessage, res: http.ServerResponse) => {
  const origin = req.headers.origin;
  if (config.cors_origins.includes('*') && !origin) {
    res.setHeader('Access-Control-Allow-Origin', '*');
  } else if (origin && (config.cors_origins.includes('*') || config.cors_origins.includes(origin))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Max-Age', '86400');
};

const read_body = (req: http.IncomingMessage, limit: number) =>
  new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > limit) {
        reject(new ApiError(413, 'payload_too_large', 'The request is too large.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });

const send = (res: http.ServerResponse, status: number, payload: unknown, headers: Record<string, string | string[]> = {}) => {
  const text = payload === undefined ? '' : JSON.stringify(payload);
  res.statusCode = status;
  for (const [key, value] of Object.entries(headers)) res.setHeader(key, value);
  if (text) res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Length', Buffer.byteLength(text));
  res.end(text);
};

export const create_server = () =>
  http.createServer(async (req, res) => {
    apply_cors(req, res);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }
    try {
      const url = new URL(req.url ?? '/', 'http://localhost');
      const method = req.method ?? 'GET';
      let match: Route | undefined;
      let params: Record<string, string> = {};
      for (const item of routes) {
        if (item.method !== method) continue;
        const found = item.pattern.exec(url.pathname);
        if (found) {
          match = item;
          params = Object.fromEntries(item.keys.map((key, index) => [key, decodeURIComponent(found[index + 1])]));
          break;
        }
      }
      if (!match) throw not_found('This endpoint does not exist.');

      const user = resolve_user(req);
      if (match.access !== 'public') {
        if (!user) throw new ApiError(401, 'unauthorized', 'Sign in to continue.');
        if (Array.isArray(match.access) && !match.access.includes(user.role)) {
          throw new ApiError(403, 'forbidden', 'You do not have access to this action.');
        }
      }

      let body: any = {};
      let raw: Buffer | null = null;
      if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
        const buffer = await read_body(req, match.raw ? 3 * 1024 * 1024 : 1024 * 1024);
        if (match.raw) raw = buffer;
        else if (buffer.length) {
          if (!String(req.headers['content-type'] ?? '').includes('application/json')) {
            throw new ApiError(415, 'unsupported_media_type', 'Send the request as JSON.');
          }
          try {
            body = JSON.parse(buffer.toString('utf8'));
          } catch {
            throw new ApiError(400, 'bad_json', 'The request body is not valid JSON.');
          }
          if (body === null || typeof body !== 'object' || Array.isArray(body)) {
            throw new ApiError(400, 'bad_json', 'The request body must be a JSON object.');
          }
        }
      }

      const secure = req.headers['x-forwarded-proto'] === 'https' || Boolean((req.socket as any).encrypted);
      const result = await match.handler({ req, res, params, query: url.searchParams, body, raw, user, secure });
      if (res.writableEnded) return;
      if (result instanceof Reply) send(res, result.status, { data: result.data, meta: result.meta }, result.headers);
      else if (result === undefined) send(res, 204, undefined);
      else send(res, 200, { data: result });
    } catch (error) {
      if (error instanceof ApiError) {
        send(res, error.status, { error: { code: error.code, message: error.message, fields: error.fields } });
      } else {
        console.error('unhandled error', error instanceof Error ? error.message : error);
        send(res, 500, { error: { code: 'server_error', message: 'Something went wrong. Please try again.' } });
      }
    }
  });
