import type { RequestHandler } from 'express';
import { require_admin } from '../auth/middleware.js';

export const admin_guard_for_writes: RequestHandler = (req, res, next) => {
  if (req.method === 'GET') {
    next();
    return;
  }
  require_admin(req, res, next);
};
