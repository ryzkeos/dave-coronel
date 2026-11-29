import { hash_password } from "../../modules/auth/password.js";
import { find_user_by_email, insert_user, type UserRow } from "../../modules/auth/user_repository.js";
import { insert_task, list_tasks, update_task } from "../../modules/tasks/task_repository.js";
import type { TaskPriority } from "../../shared/constants/domain.js";
import type { Environment } from "../../config/environment.js";
import type { Db } from "./connection.js";

export interface SeedAccount {
  email: string;
  password: string;
  first_name: string;
  last_name: string;
}

export interface ResetCounts {
  users: number;
  tasks: number;
  sessions: number;
  avatars: number;
}

type MockTask = [day: number, title: string, time: string | null, priority: TaskPriority, notes: string];

const ADMIN_TASKS: MockTask[] = [
  [1, "Weekly Planning", "08:30", "medium", "Set the goals for the month."],
  [2, "Team Standup", "09:00", "medium", "Share the weekly progress."],
  [3, "Submit Project Proposal", "13:00", "high", "Send the final file to the adviser."],
  [4, "Grocery Shopping", null, "low", "Rice, eggs, milk and vegetables."],
  [5, "Gym Session", "17:30", "low", ""],
  [6, "Review Pull Requests", "10:00", "high", ""],
  [8, "Client Meeting", "14:00", "high", "Show the calendar demo."],
  [9, "Pay Electric Bill", null, "high", "Due this week."],
  [10, "Library Research", "15:30", "medium", "Find three sources for the report."],
  [11, "Team Retro", "16:00", "medium", ""],
  [12, "Doctor Checkup", "09:30", "high", "Bring the lab results."],
  [13, "Laundry", null, "low", ""],
  [14, "Prepare Presentation Slides", "11:00", "high", "Keep it to ten slides."],
  [15, "Study for Midterm Exam", "19:00", "high", "Chapters 4 to 7."],
  [15, "Call Mom", "18:00", "low", ""],
  [15, "Plan Sprint Goals", "10:00", "medium", ""],
  [15, "Submit Expense Report", null, "medium", ""],
  [16, "Dentist Appointment", "14:00", "high", "Bring the insurance card."],
  [17, "Car Maintenance", "08:00", "medium", "Oil change and tire check."],
  [18, "Birthday Dinner", "19:30", "low", "Book the table for six."],
  [19, "Write Test Cases", "10:30", "medium", ""],
  [20, "Team Standup", "09:00", "medium", ""],
  [22, "Backup Project Files", null, "medium", ""],
  [23, "Practice Presentation", "15:00", "high", "Time it with a stopwatch."],
  [24, "Final Presentation", "13:30", "high", "Wear the formal outfit."],
  [25, "Grocery Shopping", null, "low", ""],
  [27, "Clean the Workspace", "16:30", "low", ""],
  [28, "Monthly Budget Review", "20:00", "medium", "Check the savings goal."],
  [30, "Plan Next Month", "09:00", "medium", ""],
];

const MOCK_ACCOUNTS: { first_name: string; last_name: string; email: string; tasks: MockTask[] }[] = [
  {
    first_name: "Maya",
    last_name: "Santos",
    email: "maya.santos@local.com",
    tasks: [
      [3, "Design Review", "10:00", "high", ""],
      [7, "Yoga Class", "07:00", "low", ""],
      [12, "Submit Thesis Outline", null, "high", "Send to the panel."],
      [15, "Lunch with Team", "12:00", "low", ""],
      [21, "Dentist Appointment", "15:00", "medium", ""],
      [26, "Pay Internet Bill", null, "medium", ""],
    ],
  },
  {
    first_name: "Luis",
    last_name: "Reyes",
    email: "luis.reyes@local.com",
    tasks: [
      [2, "Sprint Planning", "09:30", "high", ""],
      [6, "Soccer Practice", "17:00", "low", ""],
      [11, "Code Review", "14:30", "medium", ""],
      [15, "Parent Meeting", "16:00", "high", ""],
      [22, "Buy Birthday Gift", null, "low", ""],
      [29, "Release Day", "10:00", "high", "Deploy and monitor."],
    ],
  },
];

export function admin_of(env: Environment): SeedAccount {
  return {
    email: env.SEED_ADMIN_EMAIL,
    password: env.SEED_ADMIN_PASSWORD,
    first_name: env.SEED_ADMIN_FIRST_NAME,
    last_name: env.SEED_ADMIN_LAST_NAME,
  };
}

export async function ensure_account(db: Db, account: SeedAccount): Promise<{ user: UserRow; created: boolean }> {
  const existing = find_user_by_email(db, account.email);
  if (existing) return { user: existing, created: false };
  const user = insert_user(db, {
    first_name: account.first_name,
    last_name: account.last_name,
    email: account.email,
    password_hash: await hash_password(account.password),
  });
  return { user, created: true };
}

export function reset_database(db: Db): ResetCounts {
  const count = (table: string) => (db.prepare(`SELECT COUNT(*) AS total FROM ${table}`).get() as { total: number }).total;
  const counts = { users: count("user"), tasks: count("task"), sessions: count("session"), avatars: count("user_avatar") };
  db.transaction(() => {
    db.exec("DELETE FROM task; DELETE FROM user_avatar; DELETE FROM session; DELETE FROM user;");
    db.exec("DELETE FROM sqlite_sequence WHERE name IN ('task', 'user');");
  })();
  db.exec("VACUUM");
  return counts;
}

function date_in_month(today: Date, day: number): string {
  const last = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(Math.min(day, last))}`;
}

function add_mock_tasks(db: Db, user: UserRow, tasks: MockTask[], today: Date): number {
  if (list_tasks(db, user.id, { limit: 1 }).total > 0) return 0;
  const today_text = date_in_month(today, today.getDate());
  for (const [day, title, start_time, priority, notes] of tasks) {
    const task_date = date_in_month(today, day);
    const task = insert_task(db, user.id, { task_date, title, start_time, priority, notes });
    if (task_date < today_text) update_task(db, user.id, task.id, { done: true });
  }
  return tasks.length;
}

export async function seed_mockup(db: Db, admin: SeedAccount, mock_password: string, today = new Date()) {
  const admin_result = await ensure_account(db, admin);
  const summary = [{ email: admin.email, created: admin_result.created, tasks: add_mock_tasks(db, admin_result.user, ADMIN_TASKS, today) }];
  for (const mock of MOCK_ACCOUNTS) {
    const result = await ensure_account(db, { ...mock, password: mock_password });
    summary.push({ email: mock.email, created: result.created, tasks: add_mock_tasks(db, result.user, mock.tasks, today) });
  }
  return summary;
}
