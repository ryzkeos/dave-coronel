import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Icon, type IconName } from "../components/common/icon";
import { ProfileBlock } from "../components/navigation/profile_block";
import { Logo } from "../components/common/logo";
import { Row } from "../components/common/row";
import { ThemeToggle } from "../components/common/theme_toggle";
import { use_toast } from "../components/common/toast_provider";
import { use_auth } from "../state/auth_context";

const SIDE_LINKS: { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: "/", label: "Calendar", icon: "calendar", end: true },
  { to: "/upcoming", label: "Upcoming", icon: "list" },
  { to: "/completed", label: "Completed", icon: "check_circle" },
  { to: "/profile", label: "Profile", icon: "user" },
];

export function MainLayout() {
  const { user, logout } = use_auth();
  const toast = use_toast();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  // visitors who are not logged in get the full screen landing page
  const landing = !user && (pathname === "/" || pathname === "/login" || pathname === "/signup");

  const on_logout = async () => {
    try {
      await logout();
      toast.show("You Are Logged Out", "info");
    } catch {
      toast.show("Could Not Reach the Server, but You Are Logged Out on This Device", "error");
    }
    navigate("/");
  };

  return (
    <>
      <a href="#main" className="skip_link">
        Skip to Content
      </a>
      {landing ? null : (
        <header className="app_header">
          <div className="app_header_inner">
            <Link to="/" className="brand_link">
              <Logo size={32} />
              <span className="brand_text">Dayline Tracker</span>
            </Link>
            <div className="app_header_actions">
              <ThemeToggle />
              {user ? (
                <ProfileBlock user={user} on_logout={on_logout} />
              ) : (
                <>
                  <Link to="/login" className="btn btn_secondary">
                    Log In
                  </Link>
                  <Link to="/signup" className="btn btn_primary">
                    Sign Up
                  </Link>
                </>
              )}
            </div>
          </div>
        </header>
      )}
      <div className={user ? "app_body" : "app_body app_body_plain"}>
        {user ? (
          <Row as="nav" justify="around" className="side_nav" aria-label="Main">
            {SIDE_LINKS.map((link) => (
              <NavLink key={link.to} to={link.to} end={link.end} className="side_link">
                <Icon name={link.icon} size={20} />
                <span>{link.label}</span>
              </NavLink>
            ))}
          </Row>
        ) : null}
        <main id="main" className={`page${landing ? " page_full" : ""}`} tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </>
  );
}
