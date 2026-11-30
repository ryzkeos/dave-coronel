import { load_environment } from "../src/config/environment.js";
import { open_database } from "../src/infrastructure/database/connection.js";
import { reset_database } from "../src/infrastructure/database/seeding.js";

const env = load_environment();

if (process.env.NODE_ENV === "production" && !process.argv.includes("--force")) {
  console.error("refusing to wipe a production database. run again with --force if you are sure.");
  process.exit(1);
}

const db = open_database(env.DATABASE_PATH);
const counts = reset_database(db);
db.close();

console.log(`wiped ${env.DATABASE_PATH}`);
console.log(`removed ${counts.users} users, ${counts.tasks} tasks, ${counts.sessions} sessions, ${counts.avatars} photos`);
