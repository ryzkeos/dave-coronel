import cookie_parser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { auth_router } from './auth/auth_routes.js';
import { load_session, origin_guard, require_admin, require_auth } from './auth/middleware.js';
import { user_admin_router } from './auth/user_admin_routes.js';
import { is_allowed_origin } from './config.js';
import { admin_guard_for_writes } from './routes/guards.js';
import { audit_router, report_router } from './routes/admin_routes.js';
import {
  case_router,
  contact_router,
  disease_router,
  household_router,
  people_router,
  place_router,
  quarantine_router,
  task_router,
  test_router,
  visit_router,
} from './routes/entities.js';
import { map_admin_router, map_router } from './routes/map_routes.js';
import { graph_router } from './routes/graph_routes.js';
import { alert_router, insight_router } from './routes/insight_routes.js';
import { error_handler, not_found_handler } from './utils/error_handler.js';

export function create_app() {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: (origin, done) => done(null, is_allowed_origin(origin)), credentials: true }));
  app.use('/api/admin/map/import', cookie_parser(), origin_guard, load_session, require_admin, express.json({ limit: '150mb' }));
  app.use(express.json({ limit: '200kb' }));
  app.use(cookie_parser());
  app.use(origin_guard);
  app.use(load_session);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.use('/api/auth', auth_router);

  const api = express.Router();
  api.use(require_auth);
  api.use('/admin/users', require_admin, user_admin_router);
  api.use('/admin/audit_log', require_admin, audit_router);
  api.use('/admin/map', map_admin_router);
  api.use('/map', map_router);
  api.use('/reports', report_router);
  api.use('/graph', graph_router);
  api.use('/alerts', alert_router);
  api.use('/diseases', admin_guard_for_writes, disease_router);
  api.use('/people', people_router);
  api.use('/households', household_router);
  api.use('/places', place_router);
  api.use('/visits', visit_router);
  api.use('/contacts', contact_router);
  api.use('/cases', case_router);
  api.use('/tests', test_router);
  api.use('/quarantine', quarantine_router);
  api.use('/tasks', task_router);
  api.use('/', insight_router);
  app.use('/api', api);

  app.use(not_found_handler);
  app.use(error_handler);

  return app;
}
