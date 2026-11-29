import { load_environment } from "../src/config/environment.js";
import { open_database } from "../src/infrastructure/database/connection.js";
import { admin_of, seed_mockup } from "../src/infrastructure/database/seeding.js";

const env = load_environment();
const db = open_database(env.DATABASE_PATH);
const summary = await seed_mockup(db, admin_of(env), env.SEED_MOCK_PASSWORD);
db.close();

for (const row of summary) {
  const account = row.created ? "created" : "found";
  const tasks = row.tasks > 0 ? `${row.tasks} tasks added` : "already has tasks, left as is";
  console.log(`${account} ${row.email}: ${tasks}`);
}
console.log(`admin password: ${env.SEED_ADMIN_PASSWORD}, mock account password: ${env.SEED_MOCK_PASSWORD}`);
