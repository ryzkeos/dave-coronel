import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { MonthCalendar } from "../components/calendar/month_calendar";
import { EmptyState, ErrorState } from "../components/common/state_blocks";
import { SkeletonLines } from "../components/common/skeleton";
import { use_toast } from "../components/common/toast_provider";
import { EditTaskModal } from "../components/tasks/edit_task_modal";
import { TaskForm } from "../components/tasks/task_form";
import { TaskRow } from "../components/tasks/task_list";
import { use_task_actions } from "../components/tasks/use_task_actions";
import { task_service } from "../services/task_service";
import { format_short_date, month_grid, parse_iso_date, to_iso_date, today_iso, type MonthView } from "../shared/utils/date_utils";
import { use_async_data } from "../shared/hooks/use_async_data";
import { use_auth } from "../state/auth_context";
import type { TaskInput } from "../types/api_types";

/**
 * the home page of a logged in user. the calendar is on the left, the Add Task panel is beside it,
 * and the tasks of the selected date are listed below. the selected date lives in the address
 * (/?date=2099-03-10), so a link, a reload or the back button keeps it. no date means nothing is
 * selected yet, and both panels show an empty state.
 */
export function CalendarPage() {
  const { user } = use_auth();
  const toast = use_toast();
  const [params, set_params] = useSearchParams();
  const week_start = user?.week_start ?? "monday";

  const date_param = params.get("date");
  const selected = date_param && parse_iso_date(date_param) ? date_param : null;

  const [view, set_view] = useState<MonthView>(() => {
    const start = parse_iso_date(selected ?? today_iso())!;
    return { year: start.year, month: start.month };
  });
  // choosing a date in another month (or a link to one) moves the calendar there
  useEffect(() => {
    const date = parse_iso_date(selected ?? "");
    if (date) set_view({ year: date.year, month: date.month });
  }, [selected]);

  const cells = useMemo(() => month_grid(view, week_start), [view, week_start]);
  const from = to_iso_date(cells[0]!);
  const to = to_iso_date(cells[cells.length - 1]!);
  const tasks = use_async_data(() => task_service.list({ from, to }), [from, to]);

  const actions = use_task_actions(tasks.reload);
  const select = (date: string) => set_params({ date }, { replace: true });

  const day_tasks = (tasks.data ?? []).filter((task) => task.task_date === selected);

  const add = async (input: TaskInput) => {
    await task_service.create(input);
    toast.show("Task Added", "success");
    tasks.reload();
  };

  return (
    <div className="calendar_page">
      <h1 className="visually_hidden">Calendar</h1>
      <div className="calendar_top">
        <MonthCalendar
          view={view}
          on_view_change={set_view}
          selected={selected}
          on_select={select}
          week_start={week_start}
          tasks={tasks.data ?? []}
          loading={tasks.status === "loading"}
        />
        <section className="card add_task" aria-labelledby="add_task_title">
          <div className="section_head">
            <h2 id="add_task_title">Add Task</h2>
            {selected ? <span className="section_note">{format_short_date(selected)}</span> : null}
          </div>
          {selected ? (
            <TaskForm
              key={selected}
              initial={{ task_date: selected, title: "", notes: "", start_time: null, priority: "medium" }}
              submit_label="Add Task"
              on_submit={add}
              reset_on_success
            />
          ) : (
            <EmptyState icon="calendar" title="No Date Selected" description="Pick a date on the calendar to add a task to it." />
          )}
        </section>
      </div>

      <section className="card day_tasks" aria-labelledby="day_tasks_title">
        <div className="section_head">
          <h2 id="day_tasks_title">Tasks</h2>
          {selected ? (
            <span className="section_note">
              {format_short_date(selected)}, {day_tasks.length} {day_tasks.length === 1 ? "Task" : "Tasks"}
            </span>
          ) : null}
        </div>
        {!selected ? (
          <EmptyState icon="list" title="Pick a Date" description="The tasks of the date you pick will be listed here." />
        ) : tasks.status === "error" && !tasks.data ? (
          <ErrorState message={tasks.error?.message ?? "Could Not Load Your Tasks."} on_retry={tasks.reload} />
        ) : tasks.data === null ? (
          <SkeletonLines lines={3} label="Loading Tasks" />
        ) : day_tasks.length === 0 ? (
          <EmptyState icon="inbox" title="No Tasks on This Date" description="Use the Add Task panel to plan this day." />
        ) : (
          <ul className="plain_list task_list">
            {day_tasks.map((task) => (
              <TaskRow key={task.id} task={task} busy={actions.busy_id === task.id} on_toggle={actions.toggle} on_edit={actions.start_edit} on_delete={actions.remove} />
            ))}
          </ul>
        )}
      </section>
      {actions.editing ? <EditTaskModal task={actions.editing} onClose={actions.stop_edit} on_saved={tasks.reload} /> : null}
    </div>
  );
}
