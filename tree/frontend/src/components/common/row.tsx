import type { HTMLAttributes } from "react";
import { cx } from "@/shared/utils/cx";
import styles from "./row.module.css";

type Justify = "start" | "center" | "end" | "between" | "around" | "evenly";

interface RowProps extends HTMLAttributes<HTMLDivElement> {
  justify: Justify;
  wrap?: boolean;
}

export function Row({ justify, wrap = false, className, children, ...rest }: RowProps) {
  return (
    <div {...rest} className={cx(styles.row, wrap && styles.row_wrap, styles[`row_${justify}`], className)}>
      {children}
    </div>
  );
}
