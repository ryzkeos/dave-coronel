import { useState } from "react";
import { use_confirm } from "../common/confirm_provider";
import { use_toast } from "../common/toast_provider";
import { task_service } from "../../services/task_service";
import { error_message_from } from "../../shared/utils/form_utils";
import type { Task } from "../../types/api_types";

/**
 * toggle done, edit and delete, shared by the calendar, Upcoming and Completed pages. every change
 * ends by calling `on_changed` so the page reloads its list. delete asks first.
 */
export function use_task_actions(on_changed: () => void) {
  const toast = use_toast();
  const confirm = use_confirm();
  const [busy_id, set_busy_id] = useState<number | null>(null);
  const [editing, set_editing] = useState<Task | null>(null);

  const toggle = async (task: Task) => {
    set_busy_id(task.id);
    try {
      await task_service.update(task.id, { done: !task.done });
      on_changed();
    } catch (caught) {
      toast.show(error_message_from(caught), "error");
    } finally {
      set_busy_id(null);
    }
  };

  const remove = async (task: Task) => {
    const sure = await confirm({
      title: "Delete Task",
      message: `Delete "${task.title}"? This cannot be undone.`,
      confirm_label: "Delete",
      danger: true,
    });
    if (!sure) return;
    set_busy_id(task.id);
    try {
      await task_service.remove(task.id);
      toast.show("Task Deleted", "success");
      on_changed();
    } catch (caught) {
      toast.show(error_message_from(caught), "error");
    } finally {
      set_busy_id(null);
    }
  };

  return { busy_id, editing, start_edit: set_editing, stop_edit: () => set_editing(null), toggle, remove };
}
