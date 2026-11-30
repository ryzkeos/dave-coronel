import type { ReactNode } from "react";
import { Icon } from "../common/icon";

/** the title block that the login and sign up dialogs share. */
export function AuthSubtext({ children }: { children: ReactNode }) {
  return <p className="auth_subtext">{children}</p>;
}

/** the app mark above the title of the login and sign up dialogs. it is decoration only. */
export function AuthBrand() {
  return (
    <span className="auth_brand" aria-hidden="true">
      <Icon name="calendar" size={24} />
    </span>
  );
}
