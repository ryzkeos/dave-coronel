import { Link } from "react-router-dom";
import { Avatar } from "../common/avatar";
import { IconButton } from "../common/button";
import { Icon } from "../common/icon";
import type { User } from "../../types/api_types";
import { full_name } from "../../shared/utils/format_utils";

/**
 * the profile block in the header: the picture and name open the Profile page, and the Log Out
 * icon button ends the session. there is no menu, so each action is one click.
 */
export function ProfileBlock({ user, on_logout }: { user: User; on_logout: () => void }) {
  return (
    <div className="profile_block">
      <Link to="/profile" className="profile_link" title="Profile" aria-label={`Profile of ${full_name(user)}`}>
        <Avatar user={user} />
        <span className="profile_name">{full_name(user)}</span>
      </Link>
      <IconButton label="Log Out" onClick={on_logout}>
        <Icon name="logout" />
      </IconButton>
    </div>
  );
}
