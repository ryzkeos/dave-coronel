"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Banner } from "@/components/common/banner";
import { Button } from "@/components/common/button";
import { IconButton } from "@/components/common/icon_button";
import { Modal } from "@/components/common/modal";
import { Row } from "@/components/common/row";
import { SelectField } from "@/components/common/select_field";
import { TextField } from "@/components/common/text_field";
import { MAX_ACCEPTED_ANSWERS, MAX_CHOICES, QUESTION_TYPE_LABEL } from "@/config/constants";
import { to_api_error } from "@/services/api_client";
import { quiz_service } from "@/services/quiz_service";
import { format_text } from "@/shared/utils/format_text";
import type { FullQuestion, QuestionPayload, QuestionType } from "@/types";
import styles from "./question_form_modal.module.css";

interface Choice {
  label: string;
  is_correct: boolean;
}

interface QuestionFormModalProps {
  open: boolean;
  quiz_id: number;
  question: FullQuestion | null;
  on_close: () => void;
  on_saved: () => void;
}

const blank_choices = (): Choice[] => Array.from({ length: 4 }, (_, index) => ({ label: "", is_correct: index === 0 }));
const letter = (index: number) => String.fromCharCode(65 + index);

export function QuestionFormModal({ open, quiz_id, question, on_close, on_saved }: QuestionFormModalProps) {
  const [type, set_type] = useState<QuestionType>("multiple_choice");
  const [prompt, set_prompt] = useState("");
  const [points, set_points] = useState("1");
  const [explanation, set_explanation] = useState("");
  const [choices, set_choices] = useState<Choice[]>(blank_choices());
  const [tf_answer, set_tf_answer] = useState<boolean | null>(null);
  const [accepted, set_accepted] = useState<string[]>([""]);
  const [errors, set_errors] = useState<Record<string, string>>({});
  const [form_error, set_form_error] = useState("");
  const [loading, set_loading] = useState(false);

  useEffect(() => {
    if (!open) return;
    set_errors({});
    set_form_error("");
    if (question) {
      set_type(question.type);
      set_prompt(question.prompt);
      set_points(String(question.points));
      set_explanation(question.explanation ?? "");
      set_choices(question.type === "multiple_choice" ? question.options.map((option) => ({ label: option.label, is_correct: option.is_correct })) : blank_choices());
      set_tf_answer(question.type === "true_false" ? (question.options.find((option) => option.is_correct)?.label === "True") : null);
      set_accepted(question.type === "identification" && question.accepted_answers.length > 0 ? question.accepted_answers : [""]);
    } else {
      set_type("multiple_choice");
      set_prompt("");
      set_points("1");
      set_explanation("");
      set_choices(blank_choices());
      set_tf_answer(null);
      set_accepted([""]);
    }
  }, [open, question]);

  function validate(): Record<string, string> {
    const next: Record<string, string> = {};
    const value = Number(points);
    if (!prompt.trim()) next.prompt = "Question is required.";
    if (!Number.isInteger(value) || value < 1 || value > 100) next.points = "Points must be a whole number from 1 to 100.";
    if (type === "multiple_choice") {
      if (choices.some((choice) => !choice.label.trim())) next.options = "Fill in every choice or remove the empty ones.";
      else if (!choices.some((choice) => choice.is_correct)) next.options = "Mark 1 correct choice.";
    }
    if (type === "true_false" && tf_answer === null) next.tf_answer = "Choose true or false.";
    if (type === "identification" && accepted.every((item) => !item.trim())) next.accepted_answers = "Add at least 1 accepted answer.";
    return next;
  }

  async function on_submit(event: FormEvent) {
    event.preventDefault();
    const next = validate();
    set_errors(next);
    set_form_error("");
    if (Object.keys(next).length > 0) return;
    const payload: QuestionPayload = { type, prompt, explanation, points: Number(points) };
    if (type === "multiple_choice") payload.options = choices.map((choice) => ({ label: choice.label, is_correct: choice.is_correct }));
    if (type === "true_false") payload.tf_answer = tf_answer === true;
    if (type === "identification") payload.accepted_answers = accepted.map((item) => item.trim()).filter(Boolean);
    set_loading(true);
    try {
      if (question) await quiz_service.edit_question(question.id, payload);
      else await quiz_service.add_question(quiz_id, payload);
      on_saved();
    } catch (caught) {
      const error = to_api_error(caught);
      set_errors(error.fields);
      if (Object.keys(error.fields).length === 0) set_form_error(error.message);
    } finally {
      set_loading(false);
    }
  }

  const choice_error = errors.options ?? Object.entries(errors).find(([key]) => key.startsWith("options."))?.[1];

  return (
    <Modal
      open={open}
      size="large"
      title={question ? "Edit Question" : "Add Question"}
      on_close={on_close}
      busy={loading}
      footer={
        <>
          <Button onClick={on_close} disabled={loading}>Cancel</Button>
          <Button variant="primary" type="submit" form="question_form" loading={loading}>
            {question ? "Save Changes" : "Add Question"}
          </Button>
        </>
      }
    >
      <form id="question_form" className={styles.form} onSubmit={on_submit} noValidate>
        {form_error ? <Banner tone="error">{form_error}</Banner> : null}
        <div className={styles.row}>
          <SelectField
            label="Question Type"
            value={type}
            onChange={(event) => set_type(event.target.value as QuestionType)}
            options={(Object.keys(QUESTION_TYPE_LABEL) as QuestionType[]).map((value) => ({ value, label: QUESTION_TYPE_LABEL[value] }))}
          />
          <TextField label="Points" type="number" inputMode="numeric" min={1} max={100} value={points} onChange={(event) => set_points(event.target.value)} error={errors.points} />
        </div>
        <TextField multiline label="Question" value={prompt} maxLength={1000} onChange={(event) => set_prompt(event.target.value)} error={errors.prompt} />

        {type === "multiple_choice" ? (
          <div className={styles.group}>
            <span className={styles.group_title}>{format_text("Choices (Select The Correct One)")}</span>
            {choices.map((choice, index) => (
              <div key={index} className={styles.choice}>
                <label className={styles.mark}>
                  <input
                    type="radio"
                    name="correct_choice"
                    checked={choice.is_correct}
                    onChange={() => set_choices((current) => current.map((item, position) => ({ ...item, is_correct: position === index })))}
                  />
                  <span className="visually_hidden">{format_text(`Mark choice ${letter(index)} as correct`)}</span>
                </label>
                <div className={styles.choice_field}>
                  <TextField
                    label={`Choice ${letter(index)}`}
                    value={choice.label}
                    maxLength={200}
                    onChange={(event) => set_choices((current) => current.map((item, position) => (position === index ? { ...item, label: event.target.value } : item)))}
                    error={errors[`options.${index}.label`]}
                  />
                </div>
                {choices.length > 2 ? (
                  <IconButton
                    tone="danger"
                    icon="trash"
                    label={`Remove Choice ${letter(index)}`}
                    onClick={() =>
                      set_choices((current) => {
                        const next = current.filter((_, position) => position !== index);
                        return next.some((item) => item.is_correct) ? next : next.map((item, position) => ({ ...item, is_correct: position === 0 }));
                      })
                    }
                  />
                ) : (
                  <span className={styles.remove_slot} />
                )}
              </div>
            ))}
            <div className={styles.group_error}>{choice_error ? format_text(choice_error) : null}</div>
            <Row justify="between">
              <Button icon="plus" disabled={choices.length >= MAX_CHOICES} title={choices.length >= MAX_CHOICES ? "You can add up to 6 choices" : undefined} onClick={() => set_choices((current) => [...current, { label: "", is_correct: false }])}>
                Add Choice
              </Button>
            </Row>
          </div>
        ) : null}

        {type === "true_false" ? (
          <div className={styles.group}>
            <span className={styles.group_title}>{format_text("Correct Answer")}</span>
            <Row justify="around">
              {[true, false].map((value) => (
                <label key={String(value)} className={styles.tf_option}>
                  <input type="radio" name="tf_answer" checked={tf_answer === value} onChange={() => set_tf_answer(value)} />
                  {value ? "True" : "False"}
                </label>
              ))}
            </Row>
            <div className={styles.group_error}>{errors.tf_answer ? format_text(errors.tf_answer) : null}</div>
          </div>
        ) : null}

        {type === "identification" ? (
          <div className={styles.group}>
            <span className={styles.group_title}>{format_text("Accepted Answers")}</span>
            {accepted.map((answer, index) => (
              <div key={index} className={styles.choice}>
                <div className={styles.choice_field}>
                  <TextField label={`Answer ${index + 1}`} value={answer} maxLength={200} onChange={(event) => set_accepted((current) => current.map((item, position) => (position === index ? event.target.value : item)))} />
                </div>
                {accepted.length > 1 ? (
                  <IconButton tone="danger" icon="trash" label={`Remove Answer ${index + 1}`} onClick={() => set_accepted((current) => current.filter((_, position) => position !== index))} />
                ) : (
                  <span className={styles.remove_slot} />
                )}
              </div>
            ))}
            <div className={styles.group_error}>{errors.accepted_answers ? format_text(errors.accepted_answers) : null}</div>
            <Row justify="between">
              <Button icon="plus" disabled={accepted.length >= MAX_ACCEPTED_ANSWERS} title={accepted.length >= MAX_ACCEPTED_ANSWERS ? "You can add up to 5 answers" : undefined} onClick={() => set_accepted((current) => [...current, ""])}>
                Add Answer
              </Button>
            </Row>
          </div>
        ) : null}

        <TextField multiline label="Explanation (Optional)" value={explanation} maxLength={1000} onChange={(event) => set_explanation(event.target.value)} error={errors.explanation} />
      </form>
    </Modal>
  );
}
