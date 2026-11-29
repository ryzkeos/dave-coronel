import { Logo } from "../components/common/logo";
import { Row } from "../components/common/row";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { LoginDialog } from "../components/auth/login_dialog";
import { SignupDialog } from "../components/auth/signup_dialog";
import { Icon } from "../components/common/icon";

type Dialog = "login" | "signup" | null;

const dialog_for_path = (pathname: string): Dialog => (pathname === "/login" ? "login" : pathname === "/signup" ? "signup" : null);

// a small decorative month, so visitors see what the app looks like. it is not real data.
const PREVIEW_DAYS = Array.from({ length: 35 }, (_, index) => index - 1);
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const CHIPS = ["Month View", "Daily Tasks", "Light and Dark"];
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
      <div className="landing_orb landing_orb_a" aria-hidden="true" />
      <div className="landing_orb landing_orb_b" aria-hidden="true" />
      <div className="landing_content">
        <span className="landing_badge">
          <Logo size={22} />
          Dayline Tracker
        </span>
        <h1 id="landing_title">
          Plan Every Day, <span className="landing_accent">One Date at a Time</span>
        </h1>
        <p>Pick a date, add your tasks, and see your whole month at a glance.</p>
        <Row justify="center" className="landing_actions row_buttons">
          <button type="button" className="btn btn_primary btn_hero" onClick={() => set_dialog("login")}>
            <span>Log In</span>
            <Icon name="arrow_right" />
          </button>
          <Link to="/signup" className="btn btn_hero btn_hero_ghost">
            Create an Account
          </Link>
        </Row>
        <Row as="ul" justify="center" wrap className="landing_chips plain_list">
          {CHIPS.map((chip) => (
            <li key={chip}>{chip}</li>
          ))}
        </Row>
        <div className="landing_preview" aria-hidden="true">
          {WEEKDAYS.map((name) => (
            <span key={name} className="landing_weekday">
              {name}
            </span>
          ))}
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
