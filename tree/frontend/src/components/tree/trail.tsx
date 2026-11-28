import { Fragment } from "react";
import { Icon } from "@/components/common/icon";
import type { TreeNode } from "@/types";
import styles from "./trail.module.css";

interface TrailProps {
  items: TreeNode[];
  on_select: (id: number) => void;
}

export function Trail({ items, on_select }: TrailProps) {
  return (
    <nav className={styles.trail} aria-label="Location">
      {items.map((item, index) => {
        const last = index === items.length - 1;
        return (
          <Fragment key={item.id}>
            {index > 0 ? <Icon name="chevron_right" size={14} /> : null}
            <button type="button" className={last ? `${styles.item} ${styles.current}` : styles.item} title={item.name} disabled={last} aria-current={last ? "page" : undefined} onClick={() => on_select(item.id)}>
              {item.name}
            </button>
          </Fragment>
        );
      })}
    </nav>
  );
}
