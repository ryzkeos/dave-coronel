import Link from "next/link";
import { APP_NAME, APP_TAGLINE } from "@/config/constants";
import { Icon } from "@/components/common/icon";
import styles from "./logo.module.css";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className={styles.logo} aria-label={`${APP_NAME} Home`}>
      <span className={styles.mark}>
        <Icon name="tree" size={22} />
      </span>
      <span className={styles.text}>
        <span className={styles.name}>{APP_NAME}</span>
        <span className={styles.tagline}>{APP_TAGLINE}</span>
      </span>
    </Link>
  );
}
