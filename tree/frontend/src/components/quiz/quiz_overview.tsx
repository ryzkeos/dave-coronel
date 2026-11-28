"use client";

import { useRouter } from "next/navigation";
import { Banner } from "@/components/common/banner";
import { Button } from "@/components/common/button";
import { Row } from "@/components/common/row";
import { SectionHead } from "@/components/common/section_head";
import { format_text } from "@/shared/utils/format_text";
import { format_date_time, format_duration, format_number, format_percent } from "@/shared/utils/formatters";
import type { QuizDetail } from "@/types";
import styles from "./quiz_overview.module.css";

export function QuizOverview({ detail, is_staff }: { detail: QuizDetail; is_staff: boolean }) {
  const router = useRouter();
  const { quiz, availability } = detail;
  const facts: [string, string][] = [
    ["Questions", format_number(quiz.question_count)],
    ["Total Points", format_number(quiz.total_points)],
    ["Time Limit", format_duration(quiz.duration_minutes)],
    ["Passing Score", format_percent(quiz.passing_percent)],
    ["Attempts Allowed", quiz.max_attempts === 0 ? "Unlimited" : format_number(quiz.max_attempts)],
    ["Opens", quiz.open_at ? format_date_time(quiz.open_at) : "Anytime"],
    ["Closes", quiz.close_at ? format_date_time(quiz.close_at) : "No Deadline"],
    ["Created By", quiz.owner_name || "N/A"],
    ["Shuffle Questions", quiz.shuffle_questions ? "Yes" : "No"],
    ["Show Answers After Submit", quiz.show_answers ? "Yes" : "No"],
  ];
  const attempts_label = quiz.max_attempts === 0 ? `${availability.attempts_used} Used` : `${availability.attempts_used} of ${quiz.max_attempts} Used`;

  return (
    <div className={styles.overview}>
      {quiz.description ? <p style={{ color: "var(--text_muted)" }}>{quiz.description}</p> : null}
      {is_staff && quiz.status === "draft" ? <Banner tone="warning">This quiz is a draft. Students cannot see it until you publish it.</Banner> : null}
      <Row wrap justify="center">
        {facts.map(([label, value]) => (
          <dl key={label} className={styles.fact}>
            <dt>{format_text(label)}</dt>
            <dd>{value}</dd>
          </dl>
        ))}
      </Row>
      {quiz.instructions ? (
        <div className={styles.instructions}>
          <SectionHead title="Instructions" />
          <p>{quiz.instructions}</p>
        </div>
      ) : null}
      {quiz.status === "published" ? (
        <div className={styles.action}>
          <Button
            variant="primary"
            icon="play"
            disabled={!availability.can_attempt}
            title={availability.reason ?? undefined}
            onClick={() => router.push(`/quiz/${quiz.node_id}/take`)}
          >
            {availability.in_progress_id ? "Resume Attempt" : "Start Quiz"}
          </Button>
          <span className={styles.action_note}>
            {availability.reason && !availability.can_attempt
              ? format_text(availability.reason)
              : `${attempts_label}${availability.best_percent !== null ? `. Best Score ${format_percent(availability.best_percent)}.` : "."}`}
          </span>
        </div>
      ) : null}
    </div>
  );
}
