import request from "supertest";
import { describe, expect, it } from "vitest";
import { make_app, signed_up_agent } from "./helpers/app_helper.js";

const TASK = { task_date: "2099-03-10", title: "Team Standup", start_time: "09:00", priority: "high", notes: "Weekly" };

async function setup() {
  const ctx = make_app();
  const { agent } = await signed_up_agent(ctx);
  return { ...ctx, agent };
}

describe("tasks", () => {
  it("needs a login", async () => {
    const { app } = make_app();
    expect((await request(app).get("/api/tasks")).status).toBe(401);
    expect((await request(app).post("/api/tasks").send(TASK)).status).toBe(401);
  });

  it("creates a task with defaults", async () => {
    const { agent } = await setup();
    const res = await agent.post("/api/tasks").send({ task_date: "2099-03-10", title: "  Buy Milk  " });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ title: "Buy Milk", priority: "medium", done: false, start_time: null, notes: "" });
  });

  it("refuses bad dates, times, priorities and empty titles", async () => {
    const { agent } = await setup();
    for (const bad of [
      { ...TASK, task_date: "2099-02-30" },
      { ...TASK, task_date: "10/03/2099" },
      { ...TASK, start_time: "25:00" },
      { ...TASK, priority: "urgent" },
      { ...TASK, title: "   " },
    ]) {
      const res = await agent.post("/api/tasks").send(bad);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("validation_failed");
    }
  });

  it("strips angle brackets from text", async () => {
    const { agent } = await setup();
    const res = await agent.post("/api/tasks").send({ ...TASK, title: "<b>Hi</b>" });
    expect(res.body.data.title).toBe("bHi/b");
  });

  it("lists by date range in time order with all day tasks first", async () => {
    const { agent } = await setup();
    await agent.post("/api/tasks").send({ ...TASK, title: "Late", start_time: "18:00" });
    await agent.post("/api/tasks").send({ ...TASK, title: "Early", start_time: "08:00" });
    await agent.post("/api/tasks").send({ task_date: "2099-03-10", title: "All Day" });
    await agent.post("/api/tasks").send({ ...TASK, task_date: "2099-04-01", title: "Other Month" });
    const res = await agent.get("/api/tasks?from=2099-03-01&to=2099-03-31");
    expect(res.body.data.map((task: { title: string }) => task.title)).toEqual(["All Day", "Early", "Late"]);
    expect(res.body.meta.total).toBe(3);
  });

  it("filters by done and by search text", async () => {
    const { agent } = await setup();
    const a = await agent.post("/api/tasks").send({ ...TASK, title: "Pay Rent" });
    await agent.post("/api/tasks").send({ ...TASK, title: "Call Mom", notes: "birthday" });
    await agent.patch(`/api/tasks/${a.body.data.id}`).send({ done: true });
    expect((await agent.get("/api/tasks?done=true")).body.data).toHaveLength(1);
    expect((await agent.get("/api/tasks?done=false")).body.data).toHaveLength(1);
    expect((await agent.get("/api/tasks?q=birth")).body.data[0].title).toBe("Call Mom");
    expect((await agent.get("/api/tasks?q=%25")).body.data).toHaveLength(0);
    expect((await agent.get("/api/tasks?from=2099-03-31&to=2099-03-01")).status).toBe(400);
  });

  it("updates, moves and clears fields", async () => {
    const { agent } = await setup();
    const { body } = await agent.post("/api/tasks").send(TASK);
    const res = await agent.patch(`/api/tasks/${body.data.id}`).send({ task_date: "2099-03-12", start_time: null, notes: "", done: true });
    expect(res.body.data).toMatchObject({ task_date: "2099-03-12", start_time: null, notes: "", done: true, title: "Team Standup" });
    expect((await agent.patch(`/api/tasks/${body.data.id}`).send({})).status).toBe(400);
  });

  it("deletes a task and then returns not found", async () => {
    const { agent } = await setup();
    const { body } = await agent.post("/api/tasks").send(TASK);
    expect((await agent.delete(`/api/tasks/${body.data.id}`)).status).toBe(200);
    expect((await agent.delete(`/api/tasks/${body.data.id}`)).status).toBe(404);
    expect((await agent.get(`/api/tasks/${body.data.id}`)).status).toBe(404);
  });

  it("keeps every user's tasks private", async () => {
    const ctx = make_app();
    const { agent: ana } = await signed_up_agent(ctx, { email: "ana@example.com" });
    const { agent: ben } = await signed_up_agent(ctx, { email: "ben@example.com" });
    const { body } = await ana.post("/api/tasks").send(TASK);
    expect((await ben.get("/api/tasks")).body.data).toHaveLength(0);
    expect((await ben.get(`/api/tasks/${body.data.id}`)).status).toBe(404);
    expect((await ben.patch(`/api/tasks/${body.data.id}`).send({ done: true })).status).toBe(404);
    expect((await ben.delete(`/api/tasks/${body.data.id}`)).status).toBe(404);
    expect((await ana.get(`/api/tasks/${body.data.id}`)).status).toBe(200);
  });
});
