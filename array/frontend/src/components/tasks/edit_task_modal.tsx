import { Button } from "../common/button";
import { Modal } from "../common/modal";
import { use_toast } from "../common/toast_provider";
import { task_service } from "../../services/task_service";
import type { Task, TaskInput } from "../../types/api_types";
import { TaskForm } from "./task_form";

interface EditTaskModalProps {
  task: Task;
  onClose: () => void;
  on_saved: () => void;
}

export function EditTaskModal({ task, onClose, on_saved }: EditTaskModalProps) {
  const toast = use_toast();
  const save = async (input: TaskInput) => {
    await task_service.update(task.id, input);
    toast.show("Task Saved", "success");
    on_saved();
    onClose();
  };
  return (
    <Modal open title="Edit Task" onClose={onClose}>
      <TaskForm
        initial={{ task_date: task.task_date, title: task.title, notes: task.notes, start_time: task.start_time, priority: task.priority }}
        submit_label="Save Changes"
        allow_date_change
        on_submit={save}
        secondary={
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
        }
      />
    </Modal>
  );
}
