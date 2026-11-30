import { Badge } from "@/components/common/badge";
import { Banner } from "@/components/common/banner";
import { Card } from "@/components/common/card";
import { SectionHead } from "@/components/common/section_head";
import { QUESTION_TYPE_LABEL } from "@/config/constants";
import { cx } from "@/shared/utils/cx";
import { format_text } from "@/shared/utils/format_text";
import { format_date_time, format_percent } from "@/shared/utils/formatters";
import type { AttemptResult } from "@/types";
import styles from "./attempt_review.module.css";

export function AttemptReview({ result, taker }: { result: AttemptResult; taker: string | null }) {
  return (
    <>
      <Card>
        <div className={styles.summary}>
          <div className={cx(styles.score, result.passed ? styles.pass : styles.fail)} aria-label={`Score ${format_percent(result.percent)}`}>
            {format_percent(result.percent)}
          </div>
          <div className={styles.facts}>
            <div className={styles.fact}>
              <span>{format_text("Result")}</span>
              <Badge tone={result.passed ? "success" : "error"}>{result.passed ? "Passed" : "Failed"}</Badge>
            </div>
            <div className={styles.fact}>
              <span>{format_text("Points")}</span>
              <strong>{`${result.score} / ${result.total_points}`}</strong>
            </div>
            <div className={styles.fact}>
              <span>{format_text("Passing Score")}</span>
              <strong>{format_percent(result.passing_percent)}</strong>
            </div>
            {taker ? (
              <div className={styles.fact}>
                <span>{format_text("Student")}</span>
                <strong>{taker}</strong>
              </div>
            ) : null}
            <div className={styles.fact}>
              <span>{format_text("Submitted")}</span>
              <strong>{format_date_time(result.submitted_at)}</strong>
            </div>
          </div>
        </div>
      </Card>
      {result.timed_out ? <Banner tone="warning">Time ran out, so this attempt was submitted automatically.</Banner> : null}
      {result.answers_hidden ? <Banner tone="info">The teacher chose to hide correct answers for this quiz.</Banner> : null}
      <Card>
        <div className={styles.review}>
          <SectionHead title="Answer Review" note={`${result.review.filter((item) => item.is_correct).length} of ${result.review.length} Correct`} />
          {result.review.map((item, index) => (
            <article key={item.id} className={cx(styles.item, item.is_correct ? styles.right : styles.wrong)}>
              <div className={styles.top}>
                <span>{`Q${index + 1} · ${format_text(QUESTION_TYPE_LABEL[item.type])}`}</span>
                <Badge tone={item.is_correct ? "success" : "error"} icon={item.is_correct ? "check" : "close"}>{item.is_correct ? "Correct" : "Incorrect"}</Badge>
              </div>
              <p className={styles.prompt}>{item.prompt}</p>
              <p className={styles.line}>
                <span className={styles.label}>{format_text("Your answer:")}</span>
                <span>{item.your_answer ?? "No Answer"}</span>
              </p>
              {!item.is_correct && item.correct_answer ? (
                <p className={styles.line}>
                  <span className={styles.label}>{format_text("Correct answer:")}</span>
                  <span>{item.correct_answer}</span>
                </p>
              ) : null}
              {item.explanation ? <p className={styles.explanation}>{item.explanation}</p> : null}
              <p className={styles.explanation}>{`${item.points_awarded} of ${item.points} ${item.points === 1 ? "Point" : "Points"}`}</p>
            </article>
          ))}
        </div>
      </Card>
    </>
  );
}
