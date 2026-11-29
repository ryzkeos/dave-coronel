import { useState, type FormEvent } from "react";
import { Button } from "../common/button";
import { Row } from "../common/row";
import { Banner } from "../common/banner";
import { SelectField } from "../common/select_field";
import { TextAreaField } from "../common/text_area_field";
import { TextField } from "../common/text_field";
import { TimeField } from "../common/time_field";
import { DateField } from "../common/date_field";
import { error_message_from, field_errors_from, required_errors, type FieldErrors } from "../../shared/utils/form_utils";
import type { TaskInput, TaskPriority } from "../../types/api_types";

export const PRIORITY_OPTIONS = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
];

interface TaskFormProps {
  initial: TaskInput;
  submit_label: string;
  /** the date can be changed only when editing. adding always uses the selected date. */
  allow_date_change?: boolean;
  on_submit: (input: TaskInput) => Promise<void>;
  /** extra buttons shown on the left of the submit button, such as Cancel */
  secondary?: React.ReactNode;
  /** reset the form after a successful submit (adding), or keep the values (editing) */
  reset_on_success?: boolean;
  form_id?: string;
}

/**
 * the one form for adding and editing a task. a failed save keeps what was typed and shows the
 * message under the field it belongs to. the submit button is the last one, on the right.
 */
export function TaskForm({ initial, submit_label, allow_date_change = false, on_submit, secondary, reset_on_success = false, form_id }: TaskFormProps) {
  const [values, set_values] = useState<TaskInput>(initial);
  const [errors, set_errors] = useState<FieldErrors>({});
  const [form_error, set_form_error] = useState<string | null>(null);
  const [saving, set_saving] = useState(false);

  const set = <K extends keyof TaskInput>(name: K, value: TaskInput[K]) => set_values((current) => ({ ...current, [name]: value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    const missing = required_errors({ title: values.title, task_date: values.task_date }, { title: "Title", task_date: "Date" });
    set_errors(missing);
    set_form_error(null);
    if (Object.keys(missing).length > 0) return;
    set_saving(true);
    try {
      await on_submit({ ...values, title: values.title.trim(), notes: values.notes.trim() });
      if (reset_on_success) set_values({ ...initial, task_date: values.task_date });
    } catch (caught) {
      set_errors(field_errors_from(caught));
      set_form_error(error_message_from(caught));
    } finally {
      set_saving(false);
    }
  };

  return (
    <form className="task_form" id={form_id} onSubmit={submit} noValidate>
      {form_error ? <Banner kind="danger">{form_error}</Banner> : null}
      <TextField label="Title" value={values.title} maxLength={120} data-autofocus onChange={(event) => set("title", event.target.value)} error={errors.title} />
      {allow_date_change ? <DateField label="Date" value={values.task_date} onChange={(value) => set("task_date", value)} error={errors.task_date} /> : null}
      <div className="field_row">
        <TimeField label="Time" empty_label="All Day" value={values.start_time ?? ""} onChange={(value) => set("start_time", value === "" ? null : value)} error={errors.start_time} />
        <SelectField label="Priority" options={PRIORITY_OPTIONS} value={values.priority} onChange={(event) => set("priority", event.target.value as TaskPriority)} error={errors.priority} />
      </div>
      <TextAreaField grow label="Notes" value={values.notes} maxLength={500} onChange={(event) => set("notes", event.target.value)} error={errors.notes} />
      <Row justify="between" className="task_form_actions row_buttons">
        {secondary}
        <Button type="submit" loading={saving}>
          {submit_label}
        </Button>
      </Row>
    </form>
  );
}
