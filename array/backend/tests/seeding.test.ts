import { describe, expect, it } from "vitest";
import { open_database } from "../src/infrastructure/database/connection.js";
import { admin_of, reset_database, seed_mockup } from "../src/infrastructure/database/seeding.js";
import { load_environment } from "../src/config/environment.js";
import { find_user_by_email } from "../src/modules/auth/user_repository.js";
import { list_tasks } from "../src/modules/tasks/task_repository.js";
import { ensure_account } from "../src/infrastructure/database/seeding.js";

const today = new Date(2026, 10, 15);

describe("seeding", () => {
  it("uses John Ruenz with admin@local.com and admin777 by default", () => {
    expect(admin_of(load_environment({}))).toEqual({ email: "admin@local.com", password: "admin777", first_name: "John", last_name: "Ruenz" });
  });

  it("creates the admin once", async () => {
    const db = open_database(":memory:");
    const admin = admin_of(load_environment({}));
    expect((await ensure_account(db, admin)).created).toBe(true);
    expect((await ensure_account(db, admin)).created).toBe(false);
    expect(find_user_by_email(db, "admin@local.com")).toMatchObject({ first_name: "John", last_name: "Ruenz" });
    expect(db.prepare("SELECT COUNT(*) AS total FROM user").get()).toEqual({ total: 1 });
  });

  it("seeds mockup tasks for the whole month, once", async () => {
    const db = open_database(":memory:");
    const admin = admin_of(load_environment({}));
    const first = await seed_mockup(db, admin, "mockup777", today);
    expect(first.map((row) => row.tasks)).toEqual([29, 6, 6]);
    const user = find_user_by_email(db, admin.email)!;
    const all = list_tasks(db, user.id, { limit: 100 });
    expect(all.total).toBe(29);
    expect(all.tasks.every((task) => task.task_date.startsWith("2026-11"))).toBe(true);
    expect(list_tasks(db, user.id, { from: "2026-11-15", to: "2026-11-15", limit: 50 }).total).toBe(4);
    expect(all.tasks.filter((task) => task.done).every((task) => task.task_date < "2026-11-15")).toBe(true);
    const second = await seed_mockup(db, admin, "mockup777", today);
    expect(second.map((row) => row.tasks)).toEqual([0, 0, 0]);
  });

  it("wipes everything and restarts the ids", async () => {
    const db = open_database(":memory:");
    const admin = admin_of(load_environment({}));
    await seed_mockup(db, admin, "mockup777", today);
    const counts = reset_database(db);
    expect(counts).toMatchObject({ users: 3, tasks: 41 });
    for (const table of ["user", "task", "session", "user_avatar"]) {
      expect(db.prepare(`SELECT COUNT(*) AS total FROM ${table}`).get()).toEqual({ total: 0 });
    }
    const again = await ensure_account(db, admin);
    expect(again.user.id).toBe(1);
  });
});
