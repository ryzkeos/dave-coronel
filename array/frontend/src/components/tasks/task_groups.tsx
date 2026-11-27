import { Link } from "react-router-dom";
import { format_long_date, format_short_date } from "../../shared/utils/date_utils";
import type { Task } from "../../types/api_types";
import { TaskRow } from "./task_list";

interface TaskGroupsProps {
  tasks: Task[];
  busy_id: number | null;
  on_toggle: (task: Task) => void;
  on_edit: (task: Task) => void;
  on_delete: (task: Task) => void;
}

/** tasks grouped under their date. each date heading links to that date on the calendar. */
export function TaskGroups({ tasks, busy_id, on_toggle, on_edit, on_delete }: TaskGroupsProps) {
  const groups: { date: string; items: Task[] }[] = [];
  for (const task of tasks) {
    const last = groups[groups.length - 1];
    if (last && last.date === task.task_date) last.items.push(task);
    else groups.push({ date: task.task_date, items: [task] });
  }
  return (
    <div className="task_groups">
      {groups.map((group) => (
        <section key={group.date} className="card task_group" aria-label={format_long_date(group.date)}>
          <div className="section_head">
            <h2>
              <Link to={`/?date=${group.date}`}>{format_short_date(group.date)}</Link>
            </h2>
            <span className="section_note">
              {group.items.length} {group.items.length === 1 ? "Task" : "Tasks"}
            </span>
          </div>
          <ul className="plain_list task_list">
            {group.items.map((task) => (
              <TaskRow key={task.id} task={task} busy={busy_id === task.id} on_toggle={on_toggle} on_edit={on_edit} on_delete={on_delete} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
