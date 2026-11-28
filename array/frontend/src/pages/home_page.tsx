import { SkeletonLines } from "../components/common/skeleton";
import { ErrorState } from "../components/common/state_blocks";
import { use_auth } from "../state/auth_context";
import { CalendarPage } from "./calendar_page";
import { LandingPage } from "./landing_page";

/** the same address shows the calendar to a logged in user and the landing page to a visitor. */
export function HomePage() {
  const { status, user, error, reload } = use_auth();
  if (status === "loading") return <SkeletonLines lines={4} label="Loading" />;
  if (status === "error") return <ErrorState title="Could Not Reach the Server" message={error?.message ?? "The Server Is Not Reachable."} on_retry={reload} />;
  return user ? <CalendarPage /> : <LandingPage />;
}
