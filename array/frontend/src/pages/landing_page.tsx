import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { LoginDialog } from "../components/auth/login_dialog";
import { SignupDialog } from "../components/auth/signup_dialog";
import { Icon } from "../components/common/icon";

type Dialog = "login" | "signup" | null;

const dialog_for_path = (pathname: string): Dialog => (pathname === "/login" ? "login" : pathname === "/signup" ? "signup" : null);

// a small decorative month, so visitors see what the app looks like. it is not real data.
const PREVIEW_DAYS = Array.from({ length: 35 }, (_, index) => index - 1);
const PREVIEW_MARKED: Record<number, number> = { 3: 1, 8: 2, 12: 1, 15: 3, 21: 1, 26: 2 };

/**
 * the first screen for visitors who are not logged in. the login and sign up dialogs
 * open over it. the addresses /login and /signup open the same page with a dialog already open.
 */
export function LandingPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [dialog, set_dialog] = useState<Dialog>(dialog_for_path(pathname));

  const close_dialog = () => {
    set_dialog(null);
    if (pathname !== "/") navigate("/", { replace: true });
  };

  return (
    <section className="landing" aria-labelledby="landing_title">
      <div className="landing_content">
        <span className="landing_brand">
          <Icon name="calendar" size={28} />
          Array
        </span>
        <h1 id="landing_title">Plan Every Day, One Date at a Time</h1>
        <p>Pick a date, add your tasks, and see your whole month at a glance.</p>
        <div className="landing_actions">
          <button type="button" className="btn btn_primary btn_hero" onClick={() => set_dialog("login")}>
            <span>Log In</span>
            <Icon name="arrow_right" />
          </button>
          <Link to="/signup" className="btn btn_hero btn_hero_ghost">
            Create an Account
          </Link>
        </div>
        <div className="landing_preview" aria-hidden="true">
          {PREVIEW_DAYS.map((day) => (
            <span key={day} className={`landing_day${day < 1 || day > 30 ? " landing_day_off" : ""}${day === 15 ? " landing_day_on" : ""}`}>
              {day >= 1 && day <= 30 ? day : ""}
              {PREVIEW_MARKED[day] ? <i>{PREVIEW_MARKED[day]}</i> : null}
            </span>
          ))}
        </div>
      </div>
      {dialog === "login" ? <LoginDialog onClose={close_dialog} /> : null}
      {dialog === "signup" ? <SignupDialog onClose={close_dialog} /> : null}
    </section>
  );
}
