import Link from "next/link";
import { APP_NAME } from "@/config/constants";
import { Icon } from "@/components/common/icon";
import styles from "./logo.module.css";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className={styles.logo} aria-label={`${APP_NAME} Home`}>
      <span className={styles.mark}>
        <Icon name="tree" size={22} />
      </span>
      <span className={styles.name}>{APP_NAME}</span>
    </Link>
  );
}
