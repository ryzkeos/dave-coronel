import "dotenv/config";
import { load_environment } from "../src/config/environment.js";
import { open_database } from "../src/infrastructure/database/connection.js";
import { hash_password } from "../src/modules/auth/password.js";
import { find_user_by_email, insert_user } from "../src/modules/auth/user_repository.js";
import { insert_task } from "../src/modules/tasks/task_repository.js";
import type { TaskPriority } from "../src/shared/constants/domain.js";

// a demo account with tasks around today, so the calendar is not empty on first run.
const env = load_environment();
const db = open_database(env.DATABASE_PATH);

if (find_user_by_email(db, env.SEED_DEMO_EMAIL)) {
  console.log(`demo user ${env.SEED_DEMO_EMAIL} already exists, nothing to do`);
} else {
  const user = insert_user(db, {
    first_name: "Demo",
    last_name: "User",
    email: env.SEED_DEMO_EMAIL,
    password_hash: await hash_password(env.SEED_DEMO_PASSWORD),
  });
  const day = (offset: number) => {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    const pad = (value: number) => String(value).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  };
  const samples: [number, string, string | null, TaskPriority, string][] = [
    [0, "Team Standup", "09:00", "medium", "Share the weekly progress."],
    [0, "Review Pull Requests", "11:30", "high", ""],
    [0, "Buy Groceries", null, "low", "Milk, eggs, rice."],
    [1, "Dentist Appointment", "14:00", "high", "Bring the insurance card."],
    [2, "Plan Sprint Goals", "10:00", "medium", ""],
    [4, "Call Mom", "18:30", "low", ""],
    [7, "Submit Expense Report", null, "medium", ""],
    [-2, "Pay Electric Bill", null, "high", ""],
  ];
  for (const [offset, title, start_time, priority, notes] of samples) {
    insert_task(db, user.id, { task_date: day(offset), title, start_time, priority, notes });
  }
  console.log(`created demo user ${env.SEED_DEMO_EMAIL} with ${samples.length} tasks`);
}
db.close();
