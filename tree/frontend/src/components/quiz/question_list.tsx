"use client";

import { useState } from "react";
import { Badge } from "@/components/common/badge";
import { Button } from "@/components/common/button";
import { ConfirmDialog } from "@/components/common/confirm_dialog";
import { EmptyState } from "@/components/common/empty_state";
import { Icon } from "@/components/common/icon";
import { IconButton } from "@/components/common/icon_button";
import { SectionHead } from "@/components/common/section_head";
import { QUESTION_TYPE_LABEL } from "@/config/constants";
import { to_api_error } from "@/services/api_client";
import { quiz_service } from "@/services/quiz_service";
import { use_toast } from "@/components/common/toast";
import type { FullQuestion, QuizDetail } from "@/types";
import { QuestionFormModal } from "./question_form_modal";
import styles from "./question_list.module.css";

interface QuestionListProps {
  detail: QuizDetail;
  on_changed: () => void;
}

export function QuestionList({ detail, on_changed }: QuestionListProps) {
  const { notify } = use_toast();
  const questions = detail.questions ?? [];
  const [form_open, set_form_open] = useState(false);
  const [editing, set_editing] = useState<FullQuestion | null>(null);
  const [deleting, set_deleting] = useState<FullQuestion | null>(null);
  const [removing, set_removing] = useState(false);

  function open_form(question: FullQuestion | null) {
    set_editing(question);
    set_form_open(true);
  }

  async function confirm_delete() {
    if (!deleting) return;
    set_removing(true);
    try {
      await quiz_service.remove_question(deleting.id);
      notify("Question deleted.", "success");
      set_deleting(null);
      on_changed();
    } catch (caught) {
      notify(to_api_error(caught).message, "error");
    } finally {
      set_removing(false);
    }
  }

  return (
    <div className={styles.list}>
      <SectionHead title="Questions" note={`${questions.length} Total, ${detail.quiz.total_points} Points`} />
      {detail.can_manage ? (
        <div>
          <Button variant="primary" icon="plus" onClick={() => open_form(null)}>
            Add Question
          </Button>
        </div>
      ) : null}
      {questions.length === 0 ? (
        <EmptyState
          icon="help"
          title="No Questions Yet"
          body={detail.can_manage ? "Add the first question to this quiz file." : "This quiz file has no questions yet."}
          action={detail.can_manage ? <Button variant="primary" icon="plus" onClick={() => open_form(null)}>Add Question</Button> : undefined}
        />
      ) : (
        questions.map((question, position) => (
          <article key={question.id} className={styles.question}>
            <div className={styles.top}>
              <span className={styles.number}>{`Q${position + 1}`}</span>
              <Badge tone="info">{QUESTION_TYPE_LABEL[question.type]}</Badge>
              <span className={styles.spacer} />
              <span className={styles.points}>{`${question.points} ${question.points === 1 ? "Point" : "Points"}`}</span>
              {detail.can_manage ? (
                <>
                  <IconButton compact icon="edit" label="Edit Question" onClick={() => open_form(question)} />
                  <IconButton compact tone="danger" icon="trash" label="Delete Question" onClick={() => set_deleting(question)} />
                </>
              ) : null}
            </div>
            <p className={styles.prompt}>{question.prompt}</p>
            {question.type === "identification" ? (
              <ul className={styles.options}>
                {question.accepted_answers.map((answer) => (
                  <li key={answer} className={`${styles.option} ${styles.correct}`}>
                    <Icon name="check" size={16} />
                    {answer}
                  </li>
                ))}
              </ul>
            ) : (
              <ul className={styles.options}>
                {question.options.map((option) => (
                  <li key={option.id} className={`${styles.option} ${option.is_correct ? styles.correct : ""}`}>
                    <Icon name={option.is_correct ? "check" : "chevron_right"} size={16} />
                    {option.label}
                  </li>
                ))}
              </ul>
            )}
            {question.explanation ? <p className={styles.explanation}>{question.explanation}</p> : null}
          </article>
        ))
      )}
      <QuestionFormModal
        open={form_open}
        quiz_id={detail.quiz.node_id}
        question={editing}
        on_close={() => set_form_open(false)}
        on_saved={() => {
          set_form_open(false);
          notify(editing ? "Question updated." : "Question added.", "success");
          on_changed();
        }}
      />
      <ConfirmDialog
        open={deleting !== null}
        title="Delete Question"
        message="This question will be removed from the quiz. Past results keep their scores. This action cannot be undone."
        confirm_label="Delete"
        danger
        loading={removing}
        on_confirm={confirm_delete}
        on_cancel={() => set_deleting(null)}
      />
    </div>
  );
}
