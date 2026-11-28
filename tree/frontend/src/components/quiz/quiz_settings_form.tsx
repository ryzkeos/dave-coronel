"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Banner } from "@/components/common/banner";
import { Button } from "@/components/common/button";
import { SectionHead } from "@/components/common/section_head";
import { TextField } from "@/components/common/text_field";
import { ToggleField } from "@/components/common/toggle_field";
import { use_toast } from "@/components/common/toast";
import { to_api_error } from "@/services/api_client";
import { quiz_service } from "@/services/quiz_service";
import { from_local_input, to_local_input } from "@/shared/utils/formatters";
import type { Quiz } from "@/types";
import styles from "./quiz_settings_form.module.css";

export function QuizSettingsForm({ quiz, on_saved }: { quiz: Quiz; on_saved: () => void }) {
  const { notify } = use_toast();
  const [instructions, set_instructions] = useState("");
  const [duration, set_duration] = useState("");
  const [passing, set_passing] = useState("60");
  const [attempts, set_attempts] = useState("0");
  const [open_at, set_open_at] = useState("");
  const [close_at, set_close_at] = useState("");
  const [shuffle, set_shuffle] = useState(false);
  const [show_answers, set_show_answers] = useState(true);
  const [errors, set_errors] = useState<Record<string, string>>({});
  const [form_error, set_form_error] = useState("");
  const [loading, set_loading] = useState(false);

  useEffect(() => {
    set_instructions(quiz.instructions ?? "");
    set_duration(quiz.duration_minutes ? String(quiz.duration_minutes) : "");
    set_passing(String(quiz.passing_percent));
    set_attempts(String(quiz.max_attempts));
    set_open_at(to_local_input(quiz.open_at));
    set_close_at(to_local_input(quiz.close_at));
    set_shuffle(quiz.shuffle_questions);
    set_show_answers(quiz.show_answers);
    set_errors({});
    set_form_error("");
  }, [quiz]);

  async function on_submit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    const duration_value = duration.trim() === "" ? null : Number(duration);
    if (duration_value !== null && (!Number.isInteger(duration_value) || duration_value < 1 || duration_value > 600)) next.duration_minutes = "Use a whole number from 1 to 600, or leave blank.";
    if (!Number.isInteger(Number(passing)) || Number(passing) < 1 || Number(passing) > 100) next.passing_percent = "Use a whole number from 1 to 100.";
    if (!Number.isInteger(Number(attempts)) || Number(attempts) < 0 || Number(attempts) > 20) next.max_attempts = "Use a whole number from 0 to 20.";
    set_errors(next);
    set_form_error("");
    if (Object.keys(next).length > 0) return;
    set_loading(true);
    try {
      await quiz_service.update(quiz.node_id, {
        instructions,
        duration_minutes: duration_value,
        passing_percent: Number(passing),
        max_attempts: Number(attempts),
        shuffle_questions: shuffle,
        show_answers,
        open_at: from_local_input(open_at),
        close_at: from_local_input(close_at),
      });
      notify("Quiz settings saved.", "success");
      on_saved();
    } catch (caught) {
      const error = to_api_error(caught);
      set_errors(error.fields);
      if (Object.keys(error.fields).length === 0) set_form_error(error.message);
    } finally {
      set_loading(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={on_submit} noValidate>
      <SectionHead title="Quiz Settings" />
      {form_error ? <Banner tone="error">{form_error}</Banner> : null}
      <TextField multiline label="Instructions (Optional)" value={instructions} maxLength={2000} onChange={(event) => set_instructions(event.target.value)} error={errors.instructions} />
      <div className={styles.row}>
        <TextField label="Time Limit In Minutes (Blank For None)" type="number" inputMode="numeric" min={1} max={600} value={duration} onChange={(event) => set_duration(event.target.value)} error={errors.duration_minutes} />
        <TextField label="Passing Score In Percent" type="number" inputMode="numeric" min={1} max={100} value={passing} onChange={(event) => set_passing(event.target.value)} error={errors.passing_percent} />
        <TextField label="Attempts Allowed (0 For Unlimited)" type="number" inputMode="numeric" min={0} max={20} value={attempts} onChange={(event) => set_attempts(event.target.value)} error={errors.max_attempts} />
      </div>
      <div className={styles.row}>
        <TextField label="Opens At (Optional)" type="datetime-local" value={open_at} onChange={(event) => set_open_at(event.target.value)} error={errors.open_at} />
        <TextField label="Closes At (Optional)" type="datetime-local" value={close_at} onChange={(event) => set_close_at(event.target.value)} error={errors.close_at} />
      </div>
      <div className={styles.toggles}>
        <ToggleField label="Shuffle Questions" checked={shuffle} onChange={(event) => set_shuffle(event.target.checked)} />
        <ToggleField label="Show Answers After Submit" checked={show_answers} onChange={(event) => set_show_answers(event.target.checked)} />
      </div>
      <div className={styles.actions}>
        <Button type="submit" variant="primary" loading={loading}>
          Save Settings
        </Button>
      </div>
    </form>
  );
}
