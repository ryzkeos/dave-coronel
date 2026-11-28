import type { HTMLAttributes } from "react";

export type RowJustify = "start" | "center" | "end" | "between" | "around" | "evenly";

interface RowProps extends HTMLAttributes<HTMLElement> {
  justify?: RowJustify;
  wrap?: boolean;
  as?: "div" | "nav" | "ul";
}

export function Row({ justify = "start", wrap = false, as: Tag = "div", className, children, ...rest }: RowProps) {
  const classes = ["row", `row_${justify}`, wrap ? "row_wrap" : "", className ?? ""].filter(Boolean).join(" ");
  return (
    <Tag className={classes} {...rest}>
      {children}
    </Tag>
  );
}
