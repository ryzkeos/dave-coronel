import { z } from "zod";
import { TASK_PRIORITIES } from "../../shared/constants/domain.js";
import { clean_optional_text, clean_text } from "../../shared/utils/text_utils.js";

/** a real calendar date written "YYYY-MM-DD". "2099-02-30" is refused. */
export const date_field = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "must be a date like 2099-03-01")
  .refine((value) => {
    const [year, month, day] = value.split("-").map(Number) as [number, number, number];
    const check = new Date(Date.UTC(year, month - 1, day));
    return check.getUTCFullYear() === year && check.getUTCMonth() === month - 1 && check.getUTCDate() === day;
  }, "must be a real date");

/** 24 hour time written "HH:MM". */
export const time_field = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "must be a time like 09:30");

const task_fields = {
  task_date: date_field,
  title: clean_text(120),
  notes: clean_optional_text(500),
  start_time: time_field.nullable().optional(),
  priority: z.enum(TASK_PRIORITIES),
};

export const create_task_schema = z.object({
  ...task_fields,
  priority: task_fields.priority.default("medium"),
});

export const update_task_schema = z
  .object({ ...task_fields, done: z.boolean() })
  .partial()
  .refine((value) => Object.keys(value).length > 0, "send at least one field to change");

export const task_query_schema = z
  .object({
    from: date_field.optional(),
    to: date_field.optional(),
    done: z.enum(["true", "false"]).optional(),
    q: z.string().trim().max(100).optional(),
    limit: z.coerce.number().int().min(1).max(500).default(500),
  })
  .refine((value) => !value.from || !value.to || value.from <= value.to, {
    message: "from must not be after to",
    path: ["to"],
  });

export const task_id_schema = z.object({ id: z.coerce.number().int().positive() });
