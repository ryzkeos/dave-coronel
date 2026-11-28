import { create_app } from './app.js';
import { purge_expired_sessions } from './auth/session.js';
import { config } from './config.js';
import { db } from './db/connection.js';
import { apply_schema } from './db/schema.js';
import { run_jobs } from './domain/jobs.js';

apply_schema(db);
purge_expired_sessions();

const safe_jobs = () => {
  try {
    run_jobs(db);
  } catch (error) {
    console.error('background jobs failed', error instanceof Error ? error.message : error);
  }
};
safe_jobs();

const purge_timer = setInterval(purge_expired_sessions, 60 * 60 * 1000);
purge_timer.unref();
const job_timer = setInterval(safe_jobs, 10 * 60 * 1000);
job_timer.unref();

const server = create_app().listen(config.port, config.host, () => {
  console.log(`api listening on http://${config.host}:${config.port}`);
});

function shutdown() {
  clearInterval(purge_timer);
  clearInterval(job_timer);
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
