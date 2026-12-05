"use client";

import { useEffect, useMemo, useOptimistic, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, ChevronRight, CircleCheck, Filter, MessageSquare, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { createTaskAction, deleteProjectAction, deleteTaskAction, updateProjectAction, updateTaskAction } from "@/app/actions";
import type { Project, Task, TaskStatus } from "@/db/schema";
import { STATUSES, STATUS_LABEL } from "@/lib/constants";
import type { TaskWithCounts } from "@/lib/data";
import { buildTaskList, type TaskListRow } from "@/lib/taskList";
import type { TaskUpdate } from "@/lib/validation";
import { Menu } from "./Menu";
import { ProjectDialog } from "./ProjectDialog";
import { ProjectIcon } from "./ProjectIcon";
import { StatusPill, TagChip } from "./StatusPill";
import { TaskPanel, type ProjectOption } from "./TaskPanel";

type Op =
  | { type: "add"; task: TaskWithCounts }
  | { type: "update"; id: string; patch: TaskUpdate }
  | { type: "delete"; id: string };

function reduce(tasks: TaskWithCounts[], op: Op): TaskWithCounts[] {
  switch (op.type) {
    case "add":
      return [...tasks, op.task];
    case "delete":
      // Deleting a Parent Task deletes its Subtasks too.
      return tasks.filter((t) => t.id !== op.id && t.parentTaskId !== op.id);
    case "update":
      return tasks.map((t) => (t.id === op.id ? ({ ...t, ...op.patch } as TaskWithCounts) : t));
  }
}

function showError(e: unknown) {
  alert(e instanceof Error ? e.message : "Something went wrong");
}

export function ProjectView({
  project,
  tasks,
  projects,
  allTags,
}: {
  project: Project;
  tasks: TaskWithCounts[];
  projects: ProjectOption[];
  allTags: string[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selectedId = searchParams.get("task");

  const [items, apply] = useOptimistic(tasks, reduce);
  const [, startTransition] = useTransition();

  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<Partial<Record<TaskStatus, boolean>>>({});
  // Parents the user expanded or collapsed by hand; otherwise a parent is open only when a filter matched a Subtask.
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [addingSubtaskTo, setAddingSubtaskTo] = useState<string | null>(null);
  // A new filter decides afresh which parents are open (see buildTaskList's autoExpanded).
  useEffect(() => setExpanded({}), [tagFilter, search]);
  const [adding, setAdding] = useState<TaskStatus | null>(null);
  const [editingProject, setEditingProject] = useState(false);

  const selected = items.find((t) => t.id === selectedId) ?? null;
  const panelOpen = !!selected;

  const projectTags = useMemo(() => [...new Set(items.flatMap((t) => t.tags))].sort(), [items]);

  const list = useMemo(() => buildTaskList(items, { tag: tagFilter, search }), [items, tagFilter, search]);
  const isOpen = (row: TaskListRow<TaskWithCounts>) => row.expandable && (expanded[row.task.id] ?? row.autoExpanded);

  // Opening/closing the panel only changes the query string; no server round trip needed.
  const openTask = (id: string) => window.history.pushState(null, "", `${pathname}?task=${id}`);
  const closeTask = () => window.history.pushState(null, "", pathname);

  function updateTask(id: string, patch: TaskUpdate) {
    startTransition(async () => {
      apply({ type: "update", id, patch });
      try {
        await updateTaskAction(id, patch);
        if (patch.projectId && patch.projectId !== project.id) {
          router.push(`/projects/${patch.projectId}?task=${id}`);
        }
      } catch (e) {
        showError(e);
      }
    });
  }

  function createTask(status: TaskStatus, title: string, parentTaskId: string | null = null) {
    const now = new Date();
    startTransition(async () => {
      apply({
        type: "add",
        task: {
          id: `temp-${now.getTime()}`,
          projectId: project.id,
          parentTaskId,
          title,
          description: "",
          status,
          tags: tagFilter ? [tagFilter] : [],
          createdAt: now,
          updatedAt: now,
          subtaskCount: 0,
          completedSubtaskCount: 0,
          commentCount: 0,
        },
      });
      try {
        await createTaskAction({
          projectId: project.id,
          parentTaskId: parentTaskId ?? undefined,
          title,
          status,
          tags: tagFilter ? [tagFilter] : [],
        });
      } catch (e) {
        showError(e);
      }
    });
  }

  function toggleDone(t: Task) {
    if (t.id.startsWith("temp-")) return;
    updateTask(t.id, { status: t.status === "completed" ? "todo" : "completed" });
  }

  function deleteTask(task: Task) {
    const n = items.filter((t) => t.parentTaskId === task.id).length;
    const also = n ? ` and its ${n} Subtask${n === 1 ? "" : "s"}` : "";
    if (!confirm(`Delete "${task.title}"${also}? This can't be undone.`)) return;
    if (selectedId === task.id || items.some((t) => t.id === selectedId && t.parentTaskId === task.id)) closeTask();
    startTransition(async () => {
      apply({ type: "delete", id: task.id });
      try {
        await deleteTaskAction(task.id);
      } catch (e) {
        showError(e);
      }
    });
  }

  async function deleteProject() {
    const n = items.length;
    const msg = n
      ? `Delete "${project.name}" and its ${n} task${n === 1 ? "" : "s"}? This can't be undone.`
      : `Delete "${project.name}"? This can't be undone.`;
    if (!confirm(msg)) return;
    try {
      await deleteProjectAction(project.id);
      router.push("/projects");
    } catch (e) {
      showError(e);
    }
  }

  const cols = panelOpen ? "grid-cols-[minmax(0,1fr)]" : "grid-cols-[minmax(0,1fr)_260px_150px]";

  return (
    <div className="flex h-full overflow-hidden">
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Header */}
        <header className="border-b border-line px-6 pt-3">
          <div className="flex items-center gap-2">
            <ProjectIcon color={project.color} size={34} />
            <ProjectName project={project} />
            <Menu
              label="Project actions"
              triggerClassName="rounded p-1 text-ink-muted hover:bg-hover hover:text-ink"
              trigger={<ChevronDown size={18} />}
              items={[
                {
                  label: "Rename / change color",
                  icon: <Pencil size={14} />,
                  onSelect: () => setEditingProject(true),
                },
                { label: "Delete project", icon: <Trash2 size={14} />, danger: true, onSelect: deleteProject },
              ]}
            />
          </div>
          <div className="mt-1 flex">
            <span className="rounded-t-md border-b-2 border-primary bg-selected px-2.5 py-1.5 text-[15px] text-primary">
              List
            </span>
            <Link
              href={`/projects/${project.id}/tests`}
              className="rounded-t-md px-2.5 py-1.5 text-[15px] text-ink-muted hover:bg-hover hover:text-ink"
            >
              Tests
            </Link>
          </div>
        </header>

        {/* Toolbar */}
        <div className="flex items-center justify-between px-6 py-3">
          <button
            type="button"
            onClick={() => {
              setCollapsed((c) => ({ ...c, todo: false }));
              setAdding("todo");
            }}
            className="flex h-8 items-center gap-1.5 rounded-md border border-line-strong px-3 text-[14px] hover:bg-hover"
          >
            <Plus size={16} />
            Add task
          </button>

          <div className="flex items-center gap-1 text-[14px] text-ink-muted">
            {tagFilter && (
              <span className="mr-1 flex items-center gap-1 rounded-full bg-selected px-2.5 py-1 text-[13px] text-primary">
                Tag: {tagFilter}
                <button type="button" aria-label="Clear tag filter" onClick={() => setTagFilter(null)}>
                  <X size={13} />
                </button>
              </span>
            )}
            <Menu
              label="Filter by tag"
              align="right"
              triggerClassName="flex h-8 items-center gap-1.5 rounded-md px-2.5 hover:bg-hover hover:text-ink"
              trigger={
                <>
                  <Filter size={15} />
                  Filter
                </>
              }
              items={
                projectTags.length
                  ? [
                      { label: "All tags", onSelect: () => setTagFilter(null) },
                      ...projectTags.map((t) => ({ label: `#${t}`, onSelect: () => setTagFilter(t) })),
                    ]
                  : [{ label: "No tags in this project", onSelect: () => {} }]
              }
            />
            {searchOpen ? (
              <div className="flex h-8 items-center gap-1.5 rounded-md border border-primary px-2">
                <Search size={15} />
                <input
                  autoFocus
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => e.key === "Escape" && (setSearch(""), setSearchOpen(false))}
                  placeholder="Search tasks"
                  className="w-44 bg-transparent text-ink outline-none"
                />
                <button
                  type="button"
                  aria-label="Close search"
                  onClick={() => {
                    setSearch("");
                    setSearchOpen(false);
                  }}
                >
                  <X size={14} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                aria-label="Search tasks"
                onClick={() => setSearchOpen(true)}
                className="rounded-md p-2 hover:bg-hover hover:text-ink"
              >
                <Search size={16} />
              </button>
            )}
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto px-6 pb-16">
          <div className={`grid ${cols} border-y border-line text-[13px] text-ink-muted`}>
            <div className="px-1.5 py-2.5">Name</div>
            {!panelOpen && <div className="border-l border-line px-3 py-2.5">Tags</div>}
            {!panelOpen && <div className="border-l border-line px-3 py-2.5">Status</div>}
          </div>

          {STATUSES.map((status) => {
            const sectionTasks = list[status];
            const isCollapsed = collapsed[status];
            return (
              <section key={status} className="mt-5">
                <button
                  type="button"
                  onClick={() => setCollapsed((c) => ({ ...c, [status]: !c[status] }))}
                  className="flex items-center gap-2 py-2 text-[18px] font-medium"
                >
                  <ChevronDown
                    size={18}
                    fill="currentColor"
                    className={`text-ink-muted transition ${isCollapsed ? "-rotate-90" : ""}`}
                  />
                  {STATUS_LABEL[status].toUpperCase()}
                  <span className="text-[14px] font-normal text-ink-faint">{sectionTasks.length}</span>
                </button>

                {!isCollapsed && (
                  <div className="border-t border-line">
                    {sectionTasks.map((row) => {
                      const t = row.task;
                      const open = isOpen(row);
                      return (
                        <div key={t.id}>
                          <TaskRow
                            task={t}
                            commentCount={t.commentCount}
                            cols={cols}
                            compact={panelOpen}
                            selected={t.id === selectedId}
                            progress={row.progress}
                            expander={
                              row.expandable
                                ? { open, toggle: () => setExpanded((e) => ({ ...e, [t.id]: !open })) }
                                : null
                            }
                            onOpen={() => !t.id.startsWith("temp-") && openTask(t.id)}
                            onToggle={() => toggleDone(t)}
                            onTagClick={setTagFilter}
                          />
                          {open && (
                            <>
                              {row.subtasks.map((sub) => (
                                <TaskRow
                                  key={sub.id}
                                  task={sub}
                                  commentCount={sub.commentCount}
                                  cols={cols}
                                  compact={panelOpen}
                                  selected={sub.id === selectedId}
                                  indent
                                  onOpen={() => !sub.id.startsWith("temp-") && openTask(sub.id)}
                                  onToggle={() => toggleDone(sub)}
                                  onTagClick={setTagFilter}
                                />
                              ))}
                              {!t.id.startsWith("temp-") && (
                                <InlineAdder
                                  label="Add subtask"
                                  indent
                                  active={addingSubtaskTo === t.id}
                                  onStart={() => setAddingSubtaskTo(t.id)}
                                  onStop={() => setAddingSubtaskTo((a) => (a === t.id ? null : a))}
                                  onCreate={(title) => createTask("todo", title, t.id)}
                                />
                              )}
                            </>
                          )}
                        </div>
                      );
                    })}
                    <InlineAdder
                      active={adding === status}
                      onStart={() => setAdding(status)}
                      onStop={() => setAdding((a) => (a === status ? null : a))}
                      onCreate={(title) => createTask(status, title)}
                    />
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </div>

      {selected && (
        <TaskPanel
          key={selected.id}
          task={selected}
          projectTasks={items}
          projects={projects}
          allTags={allTags}
          onUpdate={(patch) => updateTask(selected.id, patch)}
          onDelete={() => deleteTask(selected)}
          onClose={closeTask}
          onOpenTask={openTask}
          onToggleTask={toggleDone}
          onCreateSubtask={(title) => createTask("todo", title, selected.id)}
        />
      )}

      {editingProject && (
        <ProjectDialog
          project={{ id: project.id, name: project.name, color: project.color }}
          onClose={() => setEditingProject(false)}
        />
      )}
    </div>
  );
}

function ProjectName({ project }: { project: Project }) {
  const [name, setName] = useState(project.name);
  const [, startTransition] = useTransition();
  useEffect(() => setName(project.name), [project.name]);

  function save() {
    const n = name.trim();
    if (!n) return setName(project.name);
    if (n !== project.name) {
      startTransition(async () => {
        try {
          await updateProjectAction(project.id, { name: n });
        } catch (e) {
          showError(e);
        }
      });
    }
  }

  return (
    <input
      value={name}
      aria-label="Project name"
      onChange={(e) => setName(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        if (e.key === "Escape") {
          setName(project.name);
          (e.target as HTMLInputElement).blur();
        }
      }}
      size={Math.max(name.length, 4)}
      className="min-w-0 rounded-md border border-transparent px-1.5 py-0.5 text-[24px] font-medium outline-none hover:border-line-strong focus:border-primary"
    />
  );
}

function TaskRow({
  task,
  commentCount,
  cols,
  compact,
  selected,
  progress = null,
  expander = null,
  indent = false,
  onOpen,
  onToggle,
  onTagClick,
}: {
  task: Task;
  commentCount: number;
  cols: string;
  compact: boolean;
  selected: boolean;
  progress?: TaskListRow["progress"];
  /** Present on a Parent Task's row: the chevron that shows or hides its Subtasks. */
  expander?: { open: boolean; toggle: () => void } | null;
  /** A Subtask row, shown under its Parent Task. */
  indent?: boolean;
  onOpen: () => void;
  onToggle: () => void;
  onTagClick: (tag: string) => void;
}) {
  const done = task.status === "completed";
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => e.key === "Enter" && onOpen()}
      className={`group grid ${cols} cursor-pointer border-b border-line ${
        selected ? "bg-selected" : "hover:bg-hover"
      } ${task.id.startsWith("temp-") ? "opacity-60" : ""}`}
    >
      <div className={`flex min-w-0 items-center gap-2.5 py-2.5 pr-2 ${indent ? "pl-[60px]" : "pl-2"}`}>
        {!indent && (
          <span className="flex w-5 shrink-0 justify-center">
            {expander && (
              <button
                type="button"
                aria-label={expander.open ? "Hide subtasks" : "Show subtasks"}
                aria-expanded={expander.open}
                onClick={(e) => {
                  e.stopPropagation();
                  expander.toggle();
                }}
                className="rounded text-ink-muted hover:bg-line hover:text-ink"
              >
                <ChevronRight size={16} className={`transition ${expander.open ? "rotate-90" : ""}`} />
              </button>
            )}
          </span>
        )}
        <button
          type="button"
          aria-label={done ? "Mark incomplete" : "Mark complete"}
          onClick={(e) => {
            e.stopPropagation();
            onToggle();
          }}
          className="shrink-0"
        >
          <CircleCheck
            size={20}
            strokeWidth={1.6}
            className={done ? "fill-done text-white" : "text-ink-muted hover:text-done"}
          />
        </button>
        <span className={`truncate text-[15px] ${done ? "text-ink-faint" : ""}`}>{task.title}</span>
        {progress && (
          <span
            title={`${progress.completed} of ${progress.total} Subtasks completed`}
            className="shrink-0 rounded-full bg-hover px-1.5 text-[12px] text-ink-muted"
          >
            {progress.completed}/{progress.total}
          </span>
        )}
        {commentCount > 0 && (
          <span
            title={`${commentCount} comment${commentCount === 1 ? "" : "s"}`}
            className="flex shrink-0 items-center gap-0.5 text-[12px] text-ink-muted"
          >
            <MessageSquare size={13} />
            {commentCount}
          </span>
        )}
        {compact && task.status === "in_progress" && (
          <span className="ml-auto shrink-0">
            <StatusPill status={task.status} />
          </span>
        )}
      </div>
      {!compact && (
        <div className="flex min-w-0 items-center gap-1 overflow-hidden border-l border-line px-3">
          {task.tags.map((t) => (
            <button
              key={t}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onTagClick(t);
              }}
            >
              <TagChip tag={t} />
            </button>
          ))}
        </div>
      )}
      {!compact && (
        <div className="flex items-center border-l border-line px-3">
          <StatusPill status={task.status} />
        </div>
      )}
    </div>
  );
}

function InlineAdder({
  label = "Add task",
  indent = false,
  active,
  onStart,
  onStop,
  onCreate,
}: {
  label?: string;
  indent?: boolean;
  active: boolean;
  onStart: () => void;
  onStop: () => void;
  onCreate: (title: string) => void;
}) {
  const [title, setTitle] = useState("");

  if (!active) {
    return (
      <button
        type="button"
        onClick={onStart}
        className={`block w-full py-2.5 text-left text-[15px] text-ink-muted hover:bg-hover ${indent ? "pl-[90px]" : "pl-[60px]"}`}
      >
        {label}
      </button>
    );
  }

  return (
    <div
      className={`flex items-center gap-2.5 border-b border-line bg-selected/40 py-2 pr-2 ${indent ? "pl-[60px]" : "pl-[38px]"}`}
    >
      <CircleCheck size={20} strokeWidth={1.6} className="shrink-0 text-ink-faint" />
      <input
        autoFocus
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && title.trim()) {
            onCreate(title.trim());
            setTitle("");
          } else if (e.key === "Escape") {
            setTitle("");
            onStop();
          }
        }}
        onBlur={() => {
          if (title.trim()) onCreate(title.trim());
          setTitle("");
          onStop();
        }}
        placeholder={`Write a ${indent ? "subtask" : "task"} name, then press Enter`}
        className="flex-1 bg-transparent text-[15px] outline-none placeholder:text-ink-faint"
      />
    </div>
  );
}
