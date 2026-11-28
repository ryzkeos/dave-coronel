"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Badge } from "@/components/common/badge";
import { Button } from "@/components/common/button";
import { Card } from "@/components/common/card";
import { ConfirmDialog } from "@/components/common/confirm_dialog";
import { ErrorState } from "@/components/common/error_state";
import { Icon } from "@/components/common/icon";
import { Row } from "@/components/common/row";
import { SkeletonList } from "@/components/common/skeleton";
import { TextField } from "@/components/common/text_field";
import { use_toast } from "@/components/common/toast";
import { ApiError, to_api_error } from "@/services/api_client";
import { quiz_service, type AnswerMap } from "@/services/quiz_service";
import { format_text } from "@/shared/utils/format_text";
import { format_clock } from "@/shared/utils/formatters";
import type { AttemptSession } from "@/types";
import styles from "./quiz_taker.module.css";

type SaveState = "idle" | "saving" | "saved" | "failed";

export function QuizTaker({ quiz_id }: { quiz_id: number }) {
  const router = useRouter();
  const { notify } = use_toast();
  const [session, set_session] = useState<AttemptSession | null>(null);
  const [error, set_error] = useState<ApiError | null>(null);
  const [answers, set_answers] = useState<AnswerMap>({});
  const [save_state, set_save_state] = useState<SaveState>("idle");
  const [remaining, set_remaining] = useState<number | null>(null);
  const [confirm_open, set_confirm_open] = useState(false);
  const [submitting, set_submitting] = useState(false);
  const started = useRef(false);
  const dirty = useRef(false);
  const answers_ref = useRef<AnswerMap>({});
  const submitted = useRef(false);
  answers_ref.current = answers;

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    quiz_service
      .start(quiz_id)
      .then(({ session: next }) => {
        const initial: AnswerMap = {};
        for (const item of next.answers) initial[item.question_id] = { option_id: item.option_id, text: item.text };
        set_answers(initial);
        set_session(next);
      })
      .catch((caught) => set_error(to_api_error(caught)));
  }, [quiz_id]);

  const submit = useCallback(
    async (auto: boolean) => {
      if (!session || submitted.current) return;
      submitted.current = true;
      set_submitting(true);
      try {
        const { result } = await quiz_service.submit(session.id, answers_ref.current);
        if (auto) notify("Time is up. Your answers were submitted.", "info");
        router.replace(`/attempts/${result.id}`);
      } catch (caught) {
        submitted.current = false;
        set_submitting(false);
        set_confirm_open(false);
        const failure = to_api_error(caught);
        if (failure.code === "already_submitted") router.replace(`/attempts/${session.id}`);
        else notify(failure.message, "error");
      }
    },
    [session, router, notify],
  );

  useEffect(() => {
    if (!session?.deadline_at) return;
    const deadline = new Date(session.deadline_at).getTime();
    const tick = () => {
      const left = Math.round((deadline - Date.now()) / 1000);
      set_remaining(left);
      if (left <= 0) void submit(true);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [session, submit]);

  useEffect(() => {
    if (!session || !dirty.current) return;
    set_save_state("saving");
    const timer = setTimeout(async () => {
      try {
        await quiz_service.save_progress(session.id, answers_ref.current);
        dirty.current = false;
        set_save_state("saved");
      } catch (caught) {
        const failure = to_api_error(caught);
        if (failure.code === "time_up") router.replace(`/attempts/${session.id}`);
        else set_save_state("failed");
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [answers, session, router]);

  function change(question_id: number, value: { option_id?: number | null; text?: string | null }) {
    dirty.current = true;
    set_answers((current) => ({ ...current, [question_id]: value }));
  }

  if (error) {
    return (
      <ErrorState
        message={error.message}
        on_retry={() => {
          set_error(null);
          started.current = false;
          router.replace(`/tree?node=${quiz_id}`);
        }}
      />
    );
  }
  if (!session) return <SkeletonList rows={6} height="4rem" label="Starting Quiz" />;

  const is_answered = (id: number) => {
    const value = answers[id];
    return !!value && (value.option_id != null || (value.text ?? "").trim() !== "");
  };
  const answered_count = session.questions.filter((question) => is_answered(question.id)).length;
  const total = session.questions.length;
  const unanswered = total - answered_count;

  return (
    <div className={styles.taker}>
      <div className={styles.sticky}>
        <Card>
          <div className={styles.bar}>
            <div className={styles.bar_top}>
              <h1 className={styles.bar_title}>{session.quiz_name}</h1>
              {remaining !== null ? (
                <span className={`${styles.timer} ${remaining <= 60 ? styles.low : ""}`}>
                  <Icon name="clock" size={18} />
                  <span role="timer" aria-label="Time left">{format_clock(remaining)}</span>
                </span>
              ) : (
                <Badge tone="neutral" icon="clock">No Time Limit</Badge>
              )}
            </div>
            <div className={styles.progress} role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={answered_count} aria-label="Answered questions">
              <div className={styles.progress_fill} style={{ width: `${total ? (answered_count / total) * 100 : 0}%` }} />
            </div>
            <div className={styles.meta}>
              <span>{`${answered_count} of ${total} Answered`}</span>
              <span>{save_state === "saving" ? "Saving..." : save_state === "saved" ? "Progress Saved" : save_state === "failed" ? "Not Saved. Check Connection." : ""}</span>
            </div>
            <Row wrap justify="center">
              {session.questions.map((question, index) => (
                <button
                  key={question.id}
                  type="button"
                  className={`${styles.chip} ${is_answered(question.id) ? styles.answered : ""}`}
                  aria-label={format_text(`Go to question ${index + 1}${is_answered(question.id) ? ", answered" : ""}`)}
                  onClick={() => document.getElementById(`question_${question.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" })}
                >
                  {index + 1}
                </button>
              ))}
            </Row>
          </div>
        </Card>
      </div>

      {session.instructions ? <Card><p style={{ color: "var(--text_muted)", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{session.instructions}</p></Card> : null}

      {session.questions.map((question, index) => {
        const value = answers[question.id];
        return (
          <Card key={question.id}>
            <section className={styles.question} id={`question_${question.id}`} aria-labelledby={`prompt_${question.id}`}>
              <div className={styles.q_top}>
                <span>{`Question ${index + 1} of ${total}`}</span>
                <span>{`${question.points} ${question.points === 1 ? "Point" : "Points"}`}</span>
              </div>
              <p id={`prompt_${question.id}`} className={styles.prompt}>
                {question.prompt}
              </p>
              {question.type === "identification" ? (
                <TextField label="Your Answer" value={value?.text ?? ""} maxLength={200} autoComplete="off" onChange={(event) => change(question.id, { text: event.target.value })} />
              ) : (
                <div className={styles.options} role="radiogroup" aria-labelledby={`prompt_${question.id}`}>
                  {question.options.map((option) => (
                    <label key={option.id} className={`${styles.option} ${value?.option_id === option.id ? styles.chosen : ""}`}>
                      <input type="radio" name={`question_${question.id}`} checked={value?.option_id === option.id} onChange={() => change(question.id, { option_id: option.id })} />
                      {option.label}
                    </label>
                  ))}
                </div>
              )}
            </section>
          </Card>
        );
      })}

      <Row justify="between">
        <Button onClick={() => router.push(`/tree?node=${quiz_id}`)} disabled={submitting}>
          Save And Exit
        </Button>
        <Button variant="primary" icon="check" loading={submitting} onClick={() => set_confirm_open(true)}>
          Submit Quiz
        </Button>
      </Row>

      <ConfirmDialog
        open={confirm_open}
        title="Submit Quiz"
        message={unanswered > 0 ? `You have ${unanswered} unanswered ${unanswered === 1 ? "question" : "questions"}. Unanswered questions score zero. You cannot change answers after you submit.` : "All questions are answered. You cannot change answers after you submit. Submit your quiz now."}
        confirm_label="Submit"
        loading={submitting}
        on_confirm={() => void submit(false)}
        on_cancel={() => set_confirm_open(false)}
      />
    </div>
  );
}
