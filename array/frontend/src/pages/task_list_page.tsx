import { EmptyState, ErrorState } from "../components/common/state_blocks";
import { SkeletonLines } from "../components/common/skeleton";
import { EditTaskModal } from "../components/tasks/edit_task_modal";
import { TaskGroups } from "../components/tasks/task_groups";
import { use_task_actions } from "../components/tasks/use_task_actions";
import { task_service } from "../services/task_service";
import { use_async_data } from "../shared/hooks/use_async_data";
import { today_iso } from "../shared/utils/date_utils";

type Kind = "upcoming" | "completed";

const TEXT = {
  upcoming: {
    title: "Upcoming",
    note: "Open Tasks From Today On",
    empty_title: "Nothing Coming Up",
    empty_description: "Add a task from the calendar and it will show up here.",
  },
  completed: {
    title: "Completed",
    note: "Tasks You Marked Done, Newest First",
    empty_title: "Nothing Completed Yet",
    empty_description: "Tick a task as done and it will move here.",
  },
};

/** Upcoming and Completed are the same screen with a different query, so they share this page. */
export function TaskListPage({ kind }: { kind: Kind }) {
  const text = TEXT[kind];
  const today = today_iso();
  const result = use_async_data(async () => {
    if (kind === "upcoming") return task_service.list({ from: today, done: false });
    // newest date first
    return (await task_service.list({ done: true })).reverse();
  }, [kind, today]);
  const actions = use_task_actions(result.reload);

  return (
    <div className="stack">
      <header className="page_header">
        <h1>{text.title}</h1>
        <p className="section_note">{text.note}</p>
      </header>
      {result.status === "error" && !result.data ? (
        <ErrorState message={result.error?.message ?? "Could Not Load Your Tasks."} on_retry={result.reload} />
      ) : result.data === null ? (
        <SkeletonLines lines={5} label="Loading Tasks" />
      ) : result.data.length === 0 ? (
        <EmptyState icon={kind === "upcoming" ? "calendar" : "check_circle"} title={text.empty_title} description={text.empty_description} />
      ) : (
        <TaskGroups tasks={result.data} busy_id={actions.busy_id} on_toggle={actions.toggle} on_edit={actions.start_edit} on_delete={actions.remove} />
      )}
      {actions.editing ? <EditTaskModal task={actions.editing} onClose={actions.stop_edit} on_saved={result.reload} /> : null}
    </div>
  );
}
