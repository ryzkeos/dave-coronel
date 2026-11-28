import cookie_parser from "cookie-parser";
import express, { type Express } from "express";
import helmet from "helmet";
import type { AppContext } from "./core/app_context.js";
import { error_middleware, not_found_middleware } from "./core/middleware/error_middleware.js";
import { load_session, require_auth } from "./core/middleware/auth_middleware.js";
import { cors_middleware, origin_middleware } from "./core/middleware/origin_middleware.js";
import { create_auth_router } from "./modules/auth/auth_routes.js";
import { create_task_router } from "./modules/tasks/task_routes.js";

export type { AppContext } from "./core/app_context.js";

export function create_app(context: AppContext): Express {
  const app = express();
  app.disable("x-powered-by");
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  const production = process.env.NODE_ENV === "production";
  app.use(cors_middleware(context.env.FRONTEND_ORIGIN, production));
  app.use(express.json({ limit: "100kb" }));
  app.use(cookie_parser());
  app.use(origin_middleware(context.env.FRONTEND_ORIGIN, production));
  app.use(load_session(context));

  // public routes
  app.get("/api/health", (_req, res) => {
    res.json({ data: { status: "ok" } });
  });
  // signup and login are public. every other auth route checks the session itself.
  app.use("/api/auth", create_auth_router(context));

  // any other /api route needs a logged in user.
  app.use("/api", require_auth);
  app.use("/api/tasks", create_task_router(context));

  app.use(not_found_middleware);
  app.use(error_middleware);
  return app;
}
