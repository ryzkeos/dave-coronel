"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/common/icon";
import { Row } from "@/components/common/row";
import { cx } from "@/shared/utils/cx";
import { format_text } from "@/shared/utils/format_text";
import styles from "./section_nav.module.css";

const ITEMS: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "Dashboard", icon: "home" },
  { href: "/tree", label: "Quiz Tree", icon: "tree" },
  { href: "/attempts", label: "Attempts", icon: "list" },
];

export function SectionNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Main">
      <Row justify="around">
        {ITEMS.map((item) => {
          const current = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link key={item.href} href={item.href} className={cx(styles.link, current && styles.current)} aria-current={current ? "page" : undefined}>
              <Icon name={item.icon} size={18} />
              <span className={styles.text}>{format_text(item.label)}</span>
            </Link>
          );
        })}
      </Row>
    </nav>
  );
}
