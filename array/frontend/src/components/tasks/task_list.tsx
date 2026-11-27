import { IconButton } from "../common/button";
import { Icon } from "../common/icon";
import { format_clock } from "../../shared/utils/date_utils";
import type { Task } from "../../types/api_types";

const PRIORITY_LABEL = { low: "Low", medium: "Medium", high: "High" } as const;

interface TaskRowProps {
  task: Task;
  busy?: boolean;
  on_toggle: (task: Task) => void;
  on_edit: (task: Task) => void;
  on_delete: (task: Task) => void;
  /** show the date on the row (Upcoming and Completed), not needed inside one selected date */
  date_label?: string;
}

/** one task on one line: check, title, time, priority and the Edit and Delete icons. */
export function TaskRow({ task, busy = false, on_toggle, on_edit, on_delete, date_label }: TaskRowProps) {
  return (
    <li className={`task_row${task.done ? " task_row_done" : ""}`}>
      <button
        type="button"
        role="checkbox"
        aria-checked={task.done}
        aria-label={`${task.done ? "Mark Not Done" : "Mark Done"}: ${task.title}`}
        className="task_check"
        disabled={busy}
        onClick={() => on_toggle(task)}
      >
        <span className="task_check_box">{task.done ? <Icon name="check" size={16} /> : null}</span>
      </button>
      <span className="task_title" title={task.notes ? `${task.title}: ${task.notes}` : task.title}>
        {task.title}
      </span>
      <span className="task_meta">
        {date_label ? <span className="task_date">{date_label}</span> : null}
        <span className="task_time">
          <Icon name="clock" size={14} />
          {format_clock(task.start_time)}
        </span>
        <span className={`tag tag_priority_${task.priority}`}>{PRIORITY_LABEL[task.priority]}</span>
      </span>
      <span className="task_actions">
        <IconButton label={`Edit ${task.title}`} onClick={() => on_edit(task)} disabled={busy}>
          <Icon name="edit" />
        </IconButton>
        <IconButton label={`Delete ${task.title}`} className="btn_danger_text" onClick={() => on_delete(task)} disabled={busy}>
          <Icon name="trash" />
        </IconButton>
      </span>
    </li>
  );
}
