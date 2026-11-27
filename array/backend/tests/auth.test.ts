import request from "supertest";
import { describe, expect, it } from "vitest";
import { SIGNUP, make_app, signed_up_agent } from "./helpers/app_helper.js";

describe("auth", () => {
  it("signs up, returns the user without the hash and sets a cookie", async () => {
    const { app } = make_app();
    const res = await request(app).post("/api/auth/signup").send(SIGNUP);
    expect(res.status).toBe(201);
    expect(res.body.data.email).toBe(SIGNUP.email);
    expect(res.body.data.week_start).toBe("monday");
    expect(res.body.data.password_hash).toBeUndefined();
    expect(res.headers["set-cookie"]?.[0]).toContain("HttpOnly");
  });

  it("refuses a second account with the same email", async () => {
    const { app } = make_app();
    await request(app).post("/api/auth/signup").send(SIGNUP);
    const res = await request(app).post("/api/auth/signup").send({ ...SIGNUP, email: "ANA@example.com" });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("conflict");
  });

  it("refuses a weak password with a field detail", async () => {
    const { app } = make_app();
    const res = await request(app).post("/api/auth/signup").send({ ...SIGNUP, password: "short" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("validation_failed");
  });

  it("logs in with the right password only, with one message for both failures", async () => {
    const { app } = make_app();
    await request(app).post("/api/auth/signup").send(SIGNUP);
    const wrong = await request(app).post("/api/auth/login").send({ email: SIGNUP.email, password: "nope12345" });
    const unknown = await request(app).post("/api/auth/login").send({ email: "who@example.com", password: "nope12345" });
    expect(wrong.status).toBe(401);
    expect(unknown.body.error.message).toBe(wrong.body.error.message);
    const ok = await request(app).post("/api/auth/login").send({ email: SIGNUP.email, password: SIGNUP.password });
    expect(ok.status).toBe(200);
  });

  it("needs a session for me and ends it on logout", async () => {
    const ctx = make_app();
    expect((await request(ctx.app).get("/api/auth/me")).status).toBe(401);
    const { agent } = await signed_up_agent(ctx);
    expect((await agent.get("/api/auth/me")).status).toBe(200);
    await agent.post("/api/auth/logout");
    expect((await agent.get("/api/auth/me")).status).toBe(401);
  });

  it("changes the week start and the name", async () => {
    const ctx = make_app();
    const { agent } = await signed_up_agent(ctx);
    const res = await agent.patch("/api/auth/profile").send({ week_start: "sunday", first_name: "Anna" });
    expect(res.status).toBe(200);
    expect(res.body.data.week_start).toBe("sunday");
    expect(res.body.data.first_name).toBe("Anna");
    expect((await agent.patch("/api/auth/profile").send({ week_start: "friday" })).status).toBe(400);
  });

  it("changes the password only with the current one", async () => {
    const ctx = make_app();
    const { agent } = await signed_up_agent(ctx);
    const bad = await agent.post("/api/auth/change_password").send({ current_password: "wrong1234", new_password: "newpass123" });
    expect(bad.status).toBe(400);
    const ok = await agent.post("/api/auth/change_password").send({ current_password: SIGNUP.password, new_password: "newpass123" });
    expect(ok.status).toBe(200);
    const login = await request(ctx.app).post("/api/auth/login").send({ email: SIGNUP.email, password: "newpass123" });
    expect(login.status).toBe(200);
  });

  it("uploads, serves and removes a profile picture", async () => {
    const ctx = make_app();
    const { agent } = await signed_up_agent(ctx);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const put = await agent.put("/api/auth/avatar").set("Content-Type", "image/png").send(png);
    expect(put.status).toBe(200);
    expect(put.body.data.avatar_version).toBeTruthy();
    expect((await agent.get("/api/auth/avatar")).headers["content-type"]).toContain("image/png");
    const fake = await agent.put("/api/auth/avatar").set("Content-Type", "image/png").send(Buffer.from("not an image"));
    expect(fake.status).toBe(400);
    const del = await agent.delete("/api/auth/avatar");
    expect(del.body.data.avatar_version).toBeNull();
  });
});
