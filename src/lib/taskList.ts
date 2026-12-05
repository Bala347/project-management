/**
 * Shapes a project's tasks into what the project view shows: Top-level Tasks grouped by Status,
 * each carrying its Subtasks. Pure, so it can run on optimistic client state.
 */
import type { Task, TaskStatus } from "../db/schema";
import { STATUSES } from "./constants";

export type TaskListFilter = { tag: string | null; search: string };

export type TaskListRow<T extends Task = Task> = {
  task: T;
  /** The Subtasks to show under this task, oldest first (only the matching ones when a filter hides the rest). */
  subtasks: T[];
  /** Completed Subtasks out of all of them, filtered or not; null when the task has no Subtasks. */
  progress: { completed: number; total: number } | null;
  /** Whether the row gets a chevron to show its Subtasks. */
  expandable: boolean;
  /** Whether the row should be open because a filter matched one of its Subtasks. */
  autoExpanded: boolean;
};

export type TaskList<T extends Task = Task> = Record<TaskStatus, TaskListRow<T>[]>;

const byCreated = (a: Task, b: Task) => a.createdAt.getTime() - b.createdAt.getTime();

function matcher({ tag, search }: TaskListFilter): ((t: Task) => boolean) | null {
  const q = search.trim().toLowerCase();
  if (!tag && !q) return null;
  return (t) =>
    (!tag || t.tags.includes(tag)) &&
    (!q || t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q));
}

export function buildTaskList<T extends Task>(tasks: T[], filter: TaskListFilter): TaskList<T> {
  const matches = matcher(filter);
  const subtasksByParent = new Map<string, T[]>();
  for (const t of tasks) {
    if (!t.parentTaskId) continue;
    subtasksByParent.set(t.parentTaskId, [...(subtasksByParent.get(t.parentTaskId) ?? []), t]);
  }

  const list = Object.fromEntries(STATUSES.map((s) => [s, [] as TaskListRow<T>[]])) as TaskList<T>;
  for (const task of [...tasks].sort(byCreated)) {
    if (task.parentTaskId) continue;
    const all = (subtasksByParent.get(task.id) ?? []).sort(byCreated);
    const progress = all.length
      ? { completed: all.filter((t) => t.status === "completed").length, total: all.length }
      : null;

    let subtasks = all;
    let autoExpanded = false;
    if (matches) {
      const matching = all.filter(matches);
      if (!matches(task)) {
        // The parent is only here as context for the Subtasks that matched.
        if (matching.length === 0) continue;
        subtasks = matching;
      }
      autoExpanded = matching.length > 0;
    }

    list[task.status].push({ task, subtasks, progress, expandable: subtasks.length > 0, autoExpanded });
  }
  return list;
}
