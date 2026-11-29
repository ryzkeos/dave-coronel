import { load_environment } from "../src/config/environment.js";
import { open_database } from "../src/infrastructure/database/connection.js";
import { admin_of, ensure_account } from "../src/infrastructure/database/seeding.js";

const env = load_environment();
const db = open_database(env.DATABASE_PATH);
const admin = admin_of(env);
const { created } = await ensure_account(db, admin);

console.log(created ? `created admin ${admin.email} (${admin.first_name} ${admin.last_name})` : `admin ${admin.email} already exists, nothing to do`);
db.close();
