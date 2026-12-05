"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, CircleCheck, MoreHorizontal, PanelRightClose, Trash2 } from "lucide-react";
import type { Task, TaskStatus } from "@/db/schema";
import { STATUSES, STATUS_LABEL } from "@/lib/constants";
import type { TaskUpdate } from "@/lib/validation";
import { Comments } from "./Comments";
import { Menu } from "./Menu";
import { ProjectIcon } from "./ProjectIcon";
import { STATUS_STYLE } from "./StatusPill";
import { TagInput } from "./TagInput";

export type ProjectOption = { id: string; name: string; color: string };

export function TaskPanel({
  task,
  projectTasks,
  projects,
  allTags,
  onUpdate,
  onDelete,
  onClose,
  onOpenTask,
  onToggleTask,
  onCreateSubtask,
}: {
  task: Task;
  /** Every task in the task's project, Subtasks included. */
  projectTasks: Task[];
  projects: ProjectOption[];
  allTags: string[];
  onUpdate: (patch: TaskUpdate) => void;
  onDelete: () => void;
  onClose: () => void;
  onOpenTask: (id: string) => void;
  onToggleTask: (task: Task) => void;
  onCreateSubtask: (title: string) => void;
}) {
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const done = task.status === "completed";
  const project = projects.find((p) => p.id === task.projectId);
  const parent = task.parentTaskId ? projectTasks.find((t) => t.id === task.parentTaskId) : undefined;
  const subtasks = projectTasks.filter((t) => t.parentTaskId === task.id);
  // Possible parents: other Top-level Tasks in this project. A task with Subtasks can't have a parent.
  const parentOptions = projectTasks.filter((t) => !t.parentTaskId && t.id !== task.id && !t.id.startsWith("temp-"));

  // Keep local text in sync if the task changes elsewhere (e.g. via MCP + refresh).
  useEffect(() => setTitle(task.title), [task.title]);
  useEffect(() => setDescription(task.description), [task.description]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !(e.target instanceof HTMLElement && e.target.closest("input,textarea,select"))) onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  // auto-grow title
  useEffect(() => {
    const el = titleRef.current;
    if (el) {
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    }
  }, [title]);

  function saveTitle() {
    const t = title.trim();
    if (!t) return setTitle(task.title);
    if (t !== task.title) onUpdate({ title: t });
  }

  return (
    <aside className="flex h-full w-[52%] min-w-[420px] max-w-[880px] shrink-0 flex-col border-l border-line bg-white shadow-[-4px_0_12px_rgba(0,0,0,0.04)]">
      <div className="flex items-center justify-between border-b border-line px-6 py-3">
        <button
          type="button"
          onClick={() => onUpdate({ status: done ? "todo" : "completed" })}
          className={`flex h-8 items-center gap-1.5 rounded-md border px-3 text-[14px] ${
            done
              ? "border-done bg-[#e3f3ec] text-[#2f7556] hover:bg-[#d6efe3]"
              : "border-line-strong text-ink hover:border-done hover:bg-[#f0f8f4] hover:text-[#2f7556]"
          }`}
        >
          <Check size={15} />
          {done ? "Completed" : "Mark complete"}
        </button>
        <div className="flex items-center gap-1">
          <Menu
            label="Task actions"
            align="right"
            triggerClassName="rounded-md p-1.5 text-ink-muted hover:bg-hover hover:text-ink"
            trigger={<MoreHorizontal size={20} />}
            items={[{ label: "Delete task", icon: <Trash2 size={14} />, danger: true, onSelect: onDelete }]}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="rounded-md p-1.5 text-ink-muted hover:bg-hover hover:text-ink"
          >
            <PanelRightClose size={20} />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 pb-10 pt-5">
        {parent && (
          <button
            type="button"
            onClick={() => onOpenTask(parent.id)}
            className="-ml-1 mb-2 flex max-w-full items-center gap-1 rounded px-1 text-[13px] text-ink-muted hover:bg-hover hover:text-ink"
          >
            <ChevronLeft size={14} className="shrink-0" />
            <span className="truncate">Subtask of {parent.title}</span>
          </button>
        )}
        <textarea
          ref={titleRef}
          value={title}
          rows={1}
          onChange={(e) => setTitle(e.target.value.replace(/\n/g, ""))}
          onBlur={saveTitle}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              (e.target as HTMLTextAreaElement).blur();
            }
          }}
          aria-label="Task title"
          className="-mx-2 w-[calc(100%+16px)] resize-none overflow-hidden rounded-md border border-transparent px-2 py-1 text-[26px] font-medium leading-tight outline-none hover:border-line-strong focus:border-primary"
        />

        <dl className="mt-5 grid grid-cols-[130px_1fr] items-center gap-y-3 text-[14px]">
          <dt className="text-ink-muted">Status</dt>
          <dd>
            <select
              value={task.status}
              onChange={(e) => onUpdate({ status: e.target.value as TaskStatus })}
              aria-label="Status"
              className={`h-7 cursor-pointer rounded-full border-0 px-3 text-[13px] font-medium outline-none ${STATUS_STYLE[task.status]}`}
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </dd>

          <dt className="text-ink-muted">Project</dt>
          <dd className="flex items-center gap-2">
            {project && <ProjectIcon color={project.color} size={18} />}
            <select
              value={task.projectId}
              onChange={(e) => onUpdate({ projectId: e.target.value })}
              aria-label="Project"
              disabled={!!task.parentTaskId}
              className="h-8 cursor-pointer rounded-md border border-transparent bg-transparent px-1 outline-none hover:border-line-strong focus:border-primary disabled:cursor-default disabled:hover:border-transparent"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            {task.parentTaskId && <span className="text-[13px] text-ink-faint">Moves with its parent</span>}
          </dd>

          <dt className="text-ink-muted">Parent</dt>
          <dd className="flex items-center gap-2">
            <select
              value={task.parentTaskId ?? ""}
              onChange={(e) => onUpdate({ parentTaskId: e.target.value || null })}
              aria-label="Parent task"
              disabled={subtasks.length > 0}
              className="h-8 min-w-0 max-w-full cursor-pointer truncate rounded-md border border-transparent bg-transparent px-1 outline-none hover:border-line-strong focus:border-primary disabled:cursor-default disabled:hover:border-transparent"
            >
              <option value="">None</option>
              {parentOptions.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
            {subtasks.length > 0 && <span className="text-[13px] text-ink-faint">Has Subtasks, so it can't have a parent</span>}
          </dd>

          <dt className="self-start pt-2 text-ink-muted">Tags</dt>
          <dd>
            <TagInput tags={task.tags} suggestions={allTags} onChange={(tags) => onUpdate({ tags })} />
          </dd>
        </dl>

        <h3 className="mb-2 mt-8 text-[16px] font-medium">Description</h3>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          onBlur={() => description !== task.description && onUpdate({ description })}
          placeholder="What is this task about?"
          className="min-h-[180px] w-full resize-y rounded-lg border border-line-strong px-4 py-3 text-[15px] leading-relaxed outline-none placeholder:text-ink-muted hover:border-ink-faint focus:border-primary"
        />

        {!task.parentTaskId && (
          <Subtasks subtasks={subtasks} onOpen={onOpenTask} onToggle={onToggleTask} onCreate={onCreateSubtask} />
        )}

        {!task.id.startsWith("temp-") && <Comments taskId={task.id} />}
      </div>
    </aside>
  );
}

function Subtasks({
  subtasks,
  onOpen,
  onToggle,
  onCreate,
}: {
  subtasks: Task[];
  onOpen: (id: string) => void;
  onToggle: (task: Task) => void;
  onCreate: (title: string) => void;
}) {
  const [title, setTitle] = useState("");
  const completed = subtasks.filter((t) => t.status === "completed").length;

  function create() {
    const t = title.trim();
    if (!t) return;
    onCreate(t);
    setTitle("");
  }

  return (
    <section className="mt-8">
      <h3 className="mb-2 text-[16px] font-medium">
        Subtasks
        {subtasks.length > 0 && (
          <span className="ml-2 text-[14px] font-normal text-ink-faint">
            {completed}/{subtasks.length}
          </span>
        )}
      </h3>
      <ul className="border-t border-line">
        {subtasks.map((t) => {
          const done = t.status === "completed";
          const temp = t.id.startsWith("temp-");
          return (
            <li key={t.id} className={`flex items-center gap-2.5 border-b border-line py-2 ${temp ? "opacity-60" : ""}`}>
              <button
                type="button"
                aria-label={done ? "Mark incomplete" : "Mark complete"}
                onClick={() => !temp && onToggle(t)}
                className="shrink-0"
              >
                <CircleCheck
                  size={18}
                  strokeWidth={1.6}
                  className={done ? "fill-done text-white" : "text-ink-muted hover:text-done"}
                />
              </button>
              <button
                type="button"
                onClick={() => !temp && onOpen(t.id)}
                className={`min-w-0 flex-1 truncate text-left text-[15px] hover:underline ${done ? "text-ink-faint" : ""}`}
              >
                {t.title}
              </button>
            </li>
          );
        })}
      </ul>
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") create();
          if (e.key === "Escape") setTitle("");
        }}
        placeholder="Add a subtask, then press Enter"
        aria-label="New subtask"
        className="mt-2 w-full rounded-md border border-transparent px-1 py-1.5 text-[15px] outline-none placeholder:text-ink-faint hover:border-line-strong focus:border-primary"
      />
    </section>
  );
}
