import type { CSSProperties } from "react";
import { cx } from "@/shared/utils/cx";
import { format_text } from "@/shared/utils/format_text";
import styles from "./tree_preview.module.css";

const STEPS: { kind: string; name: string }[] = [
  { kind: "All Subjects", name: "All Subjects" },
  { kind: "Subject", name: "Mathematics" },
  { kind: "Category", name: "Algebra" },
  { kind: "Week", name: "Week 1" },
  { kind: "Topic", name: "Linear Equations" },
  { kind: "Assessment", name: "Quizzes" },
  { kind: "Quiz File", name: "One Step Equations" },
];

export function TreePreview() {
  return (
    <ol className={cx("plain_list", styles.levels)} aria-label="Example Of The Seven Tree Levels">
      {STEPS.map((step, index) => (
        <li key={step.kind} className={cx(styles.level, index === STEPS.length - 1 && styles.last)} style={{ "--depth": index } as CSSProperties}>
          <span className={styles.dot} aria-hidden="true" />
          <span className={styles.text}>
            <span className={styles.name}>{step.name}</span>
            <span className={styles.kind}>{format_text(step.kind)}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
