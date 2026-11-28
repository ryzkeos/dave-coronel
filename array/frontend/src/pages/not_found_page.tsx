import { Link } from "react-router-dom";
import { Icon } from "../components/common/icon";

export function NotFoundPage() {
  return (
    <section className="state_block">
      <Icon name="alert" size={32} className="state_icon" />
      <h1>Page Not Found</h1>
      <p>The page you are looking for does not exist.</p>
      <Link to="/" className="btn btn_primary">
        Back to Calendar
      </Link>
    </section>
  );
}
