import { IconButton } from "../common/button";
import { Icon } from "../common/icon";
import { ResponsiveLabel } from "../common/responsive_label";
import { TableWrapper } from "../common/table_wrapper";
import { format_clock } from "../../shared/utils/date_utils";
import type { Task } from "../../types/api_types";

const PRIORITY_LABEL = { low: "Low", medium: "Medium", high: "High" } as const;

interface TaskTableProps {
  tasks: Task[];
  /** names the scroll area for screen readers */
  label: string;
  busy_id?: number | null;
  on_toggle: (task: Task) => void;
  on_edit: (task: Task) => void;
  on_delete: (task: Task) => void;
}

/**
 * tasks as a real table, so Time, Priority and Actions line up in one column for every row.
 * the table scrolls inside its wrapper, never the page. the header stays in view while it scrolls.
 */
export function TaskTable({ tasks, label, busy_id = null, on_toggle, on_edit, on_delete }: TaskTableProps) {
  return (
    <TableWrapper label={label}>
      <table className="task_table">
        <colgroup>
          <col className="col_check" />
          <col className="col_title" />
          <col className="col_time" />
          <col className="col_priority" />
          <col className="col_actions" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">
              <span className="visually_hidden">Done</span>
            </th>
            <th scope="col">Title</th>
            <th scope="col">Time</th>
            <th scope="col">
              <ResponsiveLabel long="Priority" short="Pri" />
            </th>
            <th scope="col">Actions</th>
          </tr>
        </thead>
        <tbody>
          {tasks.map((task) => {
            const busy = busy_id === task.id;
            return (
              <tr key={task.id} className={task.done ? "task_row_done" : undefined}>
                <td>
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
                </td>
                <td className="truncate task_title" title={task.notes ? `${task.title}: ${task.notes}` : task.title}>
                  {task.title}
                </td>
                <td>
                  <span className="task_time">
                    <Icon name="clock" size={14} />
                    {format_clock(task.start_time)}
                  </span>
                </td>
                <td>
                  <span className={`tag tag_priority_${task.priority}`}>{PRIORITY_LABEL[task.priority]}</span>
                </td>
                <td>
                  <span className="task_actions">
                    <IconButton label={`Edit ${task.title}`} onClick={() => on_edit(task)} disabled={busy}>
                      <Icon name="edit" />
                    </IconButton>
                    <IconButton label={`Delete ${task.title}`} className="btn_danger_text" onClick={() => on_delete(task)} disabled={busy}>
                      <Icon name="trash" />
                    </IconButton>
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </TableWrapper>
  );
}
