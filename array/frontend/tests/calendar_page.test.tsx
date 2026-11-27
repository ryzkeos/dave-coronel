import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "../src/app";
import { month_grid, to_iso_date } from "../src/shared/utils/date_utils";
import { ANA, fail, mock_api, ok } from "./helpers/mock_api";

const TASK = { id: 1, task_date: "2099-03-10", title: "Team Standup", notes: "", start_time: "09:00", priority: "high", done: false, created_at: "x", updated_at: "x" };

// the calendar asks for the whole grid, so the mock path is built from the same grid
const grid = month_grid({ year: 2099, month: 3 }, "monday");
const LIST = `GET /tasks?from=${to_iso_date(grid[0]!)}&to=${to_iso_date(grid[41]!)}`;

function open(path: string) {
  window.history.pushState({}, "", path);
  return render(<App />);
}

beforeEach(() => window.localStorage.clear());
afterEach(cleanup);

describe("calendar page", () => {
  it("shows an empty state in both panels until a date is picked", async () => {
    mock_api({ "GET /auth/me": () => ok(ANA), [LIST]: () => ok([TASK]) });
    open("/");
    expect(await screen.findByText("No Date Selected")).toBeInTheDocument();
    expect(screen.getByText("Pick a Date")).toBeInTheDocument();
  });

  it("lists the tasks of the date in the address and counts them on the grid", async () => {
    mock_api({ "GET /auth/me": () => ok(ANA), [LIST]: () => ok([TASK]) });
    open("/?date=2099-03-10");
    expect(await screen.findByText("Team Standup")).toBeInTheDocument();
    expect(within(screen.getByRole("table")).getByText("9:00 AM")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Tuesday, 10 March 2099, 1 Task/ })).toBeInTheDocument();
  });

  it("lists tasks in one table with the same columns on every row", async () => {
    mock_api({ "GET /auth/me": () => ok(ANA), [LIST]: () => ok([TASK, { ...TASK, id: 2, title: "Call Mom", start_time: null, priority: "low" }]) });
    open("/?date=2099-03-10");
    const table = await screen.findByRole("table");
    expect(within(table).getAllByRole("columnheader")).toHaveLength(5);
    expect(within(table).getByRole("columnheader", { name: "Actions" })).toBeInTheDocument();
    for (const row of within(table).getAllByRole("row").slice(1)) expect(within(row).getAllByRole("cell")).toHaveLength(5);
    expect(within(table).getByText("All Day")).toBeInTheDocument();
  });

  it("adds a task to the selected date and reloads", async () => {
    let created: unknown;
    let tasks = [TASK];
    const { calls } = mock_api({
      "GET /auth/me": () => ok(ANA),
      [LIST]: () => ok(tasks),
      "POST /tasks": (body) => {
        created = body;
        tasks = [...tasks, { ...TASK, id: 2, title: "Call Mom" }];
        return ok(tasks[1], 201);
      },
    });
    open("/?date=2099-03-10");
    await screen.findByText("Team Standup");
    await userEvent.type(screen.getByLabelText("Title"), "Call Mom");
    await userEvent.click(screen.getByRole("button", { name: "Add Task" }));
    expect(await screen.findByText("Task Added")).toBeInTheDocument();
    expect(created).toMatchObject({ task_date: "2099-03-10", title: "Call Mom", priority: "medium", start_time: null });
    expect(await screen.findByText("Call Mom", { selector: ".task_title" })).toBeInTheDocument();
    expect(calls.filter((call) => call.method === "GET" && call.path.startsWith("/tasks")).length).toBeGreaterThan(1);
  });

  it("asks for a title before sending", async () => {
    const { calls } = mock_api({ "GET /auth/me": () => ok(ANA), [LIST]: () => ok([]) });
    open("/?date=2099-03-10");
    await screen.findByText("No Tasks on This Date");
    await userEvent.click(screen.getByRole("button", { name: "Add Task" }));
    expect(await screen.findByText("Title Is Required")).toBeInTheDocument();
    expect(calls.some((call) => call.method === "POST")).toBe(false);
  });

  it("keeps what was typed and shows the server message when saving fails", async () => {
    mock_api({
      "GET /auth/me": () => ok(ANA),
      [LIST]: () => ok([]),
      "POST /tasks": () => fail(400, "validation_failed", "Check the Highlighted Fields", [{ field: "title", message: "Is Too Long" }]),
    });
    open("/?date=2099-03-10");
    await screen.findByText("No Tasks on This Date");
    await userEvent.type(screen.getByLabelText("Title"), "Something");
    await userEvent.click(screen.getByRole("button", { name: "Add Task" }));
    expect(await screen.findByText("Is Too Long")).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toHaveValue("Something");
  });

  it("marks a task done", async () => {
    let done = false;
    const { calls } = mock_api({
      "GET /auth/me": () => ok(ANA),
      [LIST]: () => ok([{ ...TASK, done }]),
      "PATCH /tasks/1": (body) => {
        done = Boolean(body?.done);
        return ok({ ...TASK, done });
      },
    });
    open("/?date=2099-03-10");
    await userEvent.click(await screen.findByRole("checkbox", { name: "Mark Done: Team Standup" }));
    await waitFor(() => expect(screen.getByRole("checkbox", { name: "Mark Not Done: Team Standup" })).toBeInTheDocument());
    expect(calls.find((call) => call.method === "PATCH")?.body).toEqual({ done: true });
  });

  it("deletes only after the confirm dialog", async () => {
    let tasks = [TASK];
    const { calls } = mock_api({
      "GET /auth/me": () => ok(ANA),
      [LIST]: () => ok(tasks),
      "DELETE /tasks/1": () => {
        tasks = [];
        return ok({ deleted: true });
      },
    });
    open("/?date=2099-03-10");
    await userEvent.click(await screen.findByRole("button", { name: "Delete Team Standup" }));
    const dialog = await screen.findByRole("dialog");
    // cancel first: nothing is sent
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(calls.some((call) => call.method === "DELETE")).toBe(false);
    await userEvent.click(await screen.findByRole("button", { name: "Delete Team Standup" }));
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("No Tasks on This Date")).toBeInTheDocument();
  });

  it("moves the selection with the arrow keys", async () => {
    mock_api({ "GET /auth/me": () => ok(ANA), [LIST]: () => ok([TASK]) });
    open("/?date=2099-03-10");
    const day = await screen.findByRole("button", { name: /Tuesday, 10 March 2099/ });
    day.focus();
    await userEvent.keyboard("{ArrowRight}");
    const next = await screen.findByRole("button", { name: /Wednesday, 11 March 2099/ });
    await waitFor(() => expect(next.closest('[role="gridcell"]')).toHaveAttribute("aria-selected", "true"));
    expect(next).toHaveFocus();
  });

  it("shows an error with a retry when the list cannot load", async () => {
    let attempts = 0;
    mock_api({
      "GET /auth/me": () => ok(ANA),
      [LIST]: () => (++attempts === 1 ? fail(500, "internal_error", "Something Went Wrong") : ok([TASK])),
    });
    open("/?date=2099-03-10");
    await userEvent.click(await screen.findByRole("button", { name: "Try Again" }));
    expect(await screen.findByText("Team Standup")).toBeInTheDocument();
  });
});
