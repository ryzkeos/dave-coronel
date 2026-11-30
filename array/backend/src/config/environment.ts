import { z } from "zod";

const environment_schema = z.object({
  PORT: z.coerce.number().int().positive().default(4003),
  HOST: z.string().min(1).default("0.0.0.0"),
  DATABASE_PATH: z.string().min(1).default("./data/dayline_tracker.sqlite"),
  FRONTEND_ORIGIN: z.string().min(1).default("http://localhost:6003"),
  COOKIE_NAME: z.string().min(1).default("dayline_tracker_session"),
  SESSION_TTL_HOURS: z.coerce.number().positive().default(24),
  SEED_ADMIN_EMAIL: z.string().email().default("admin@local.com"),
  SEED_ADMIN_PASSWORD: z.string().min(8).default("admin777"),
  SEED_ADMIN_FIRST_NAME: z.string().min(1).default("John"),
  SEED_ADMIN_LAST_NAME: z.string().min(1).default("Ruenz"),
  SEED_MOCK_PASSWORD: z.string().min(8).default("mockup777"),
});

export type Environment = z.infer<typeof environment_schema>;

export function load_environment(
  source: Record<string, string | undefined> = process.env,
): Environment {
  const parsed = environment_schema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`invalid environment: ${issues}`);
  }
  return parsed.data;
}
