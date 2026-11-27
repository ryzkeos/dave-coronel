import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "../src/app";
import { ANA, fail, mock_api, ok } from "./helpers/mock_api";

function open(path: string) {
  window.history.pushState({}, "", path);
  return render(<App />);
}

afterEach(cleanup);

describe("landing and auth", () => {
  it("shows the landing page to a visitor, with no header", async () => {
    mock_api({ "GET /auth/me": () => fail(401, "unauthenticated", "Login Required") });
    open("/");
    expect(await screen.findByRole("heading", { name: "Plan Every Day, One Date at a Time" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Main" })).not.toBeInTheDocument();
  });

  it("logs in from the dialog and lands on the calendar", async () => {
    let logged_in = false;
    const { calls } = mock_api({
      "GET /auth/me": () => (logged_in ? ok(ANA) : fail(401, "unauthenticated", "Login Required")),
      "POST /auth/login": () => {
        logged_in = true;
        return ok(ANA);
      },
      "GET /tasks": () => ok([]),
    });
    // any month query is fine here, the handler map is by exact path so answer them all
    open("/login");
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText("Email"), "ana@example.com");
    await userEvent.type(within(dialog).getByLabelText("Password"), "secret123");
    await userEvent.click(within(dialog).getByRole("button", { name: "Log In" }));
    expect(await screen.findByRole("navigation", { name: "Main" })).toBeInTheDocument();
    expect(calls.find((call) => call.path === "/auth/login")?.body).toEqual({ email: "ana@example.com", password: "secret123" });
  });

  it("shows one message for a wrong login and keeps the typed email", async () => {
    mock_api({
      "GET /auth/me": () => fail(401, "unauthenticated", "Login Required"),
      "POST /auth/login": () => fail(401, "unauthenticated", "Email or Password Is Wrong"),
    });
    open("/login");
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText("Email"), "ana@example.com");
    await userEvent.type(within(dialog).getByLabelText("Password"), "wrong");
    await userEvent.click(within(dialog).getByRole("button", { name: "Log In" }));
    expect(await within(dialog).findByText("Email or Password Is Wrong")).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Email")).toHaveValue("ana@example.com");
  });

  it("checks that the two passwords match before signing up", async () => {
    const { calls } = mock_api({ "GET /auth/me": () => fail(401, "unauthenticated", "Login Required") });
    open("/signup");
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText("First Name"), "Ana");
    await userEvent.type(within(dialog).getByLabelText("Last Name"), "Cruz");
    await userEvent.type(within(dialog).getByLabelText("Email"), "ana@example.com");
    await userEvent.type(within(dialog).getByLabelText("Password", { exact: true }), "secret123");
    await userEvent.type(within(dialog).getByLabelText("Re-Enter Password"), "secret124");
    await userEvent.click(within(dialog).getByRole("button", { name: "Sign Up" }));
    expect(await within(dialog).findByText("Passwords Do Not Match")).toBeInTheDocument();
    expect(calls.some((call) => call.path === "/auth/signup")).toBe(false);
  });

  it("sends a logged out visitor from a private page to the login dialog", async () => {
    mock_api({ "GET /auth/me": () => fail(401, "unauthenticated", "Login Required") });
    open("/settings");
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });
});
