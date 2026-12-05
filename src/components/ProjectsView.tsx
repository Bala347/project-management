"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { ArrowUpDown, MoreHorizontal, Pencil, Search, Trash2 } from "lucide-react";
import { deleteProjectAction } from "@/app/actions";
import type { ProjectWithCounts } from "@/lib/data";
import { formatRelative } from "@/lib/format";
import { Menu } from "./Menu";
import { ProjectDialog, type DialogProject } from "./ProjectDialog";
import { ProjectIcon } from "./ProjectIcon";

type Sort = "modified" | "name";

export function ProjectsView({ projects }: { projects: ProjectWithCounts[] }) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("modified");
  const [dialog, setDialog] = useState<{ project?: DialogProject } | null>(null);
  const [, startTransition] = useTransition();

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = projects.filter((p) => p.name.toLowerCase().includes(q));
    return list.sort((a, b) =>
      sort === "name"
        ? a.name.localeCompare(b.name)
        : new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
  }, [projects, query, sort]);

  function remove(p: ProjectWithCounts) {
    const msg =
      p.totalTasks > 0
        ? `Delete "${p.name}" and its ${p.totalTasks} task${p.totalTasks === 1 ? "" : "s"}? This can't be undone.`
        : `Delete "${p.name}"? This can't be undone.`;
    if (confirm(msg)) startTransition(() => deleteProjectAction(p.id));
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <header className="flex items-center justify-between border-b border-line px-8 py-6">
        <h1 className="text-[24px] font-medium">Projects</h1>
        <button
          type="button"
          onClick={() => setDialog({})}
          className="h-8 rounded-md border border-line-strong px-3 text-[14px] hover:bg-hover"
        >
          Create project
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-8 pb-10">
        <div className="mt-5 flex h-10 items-center gap-2 rounded-full border border-line-strong px-4 focus-within:border-primary">
          <Search size={16} className="text-ink-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find a project"
            className="flex-1 bg-transparent text-[16px] outline-none placeholder:text-ink-muted"
          />
        </div>

        <div className="mt-6 grid grid-cols-[minmax(0,3fr)_minmax(0,1fr)_minmax(0,1fr)_40px] items-center border-b border-line px-1 pb-2 text-[13px] text-ink-muted">
          <div>Name</div>
          <div>Tasks</div>
          <button
            type="button"
            onClick={() => setSort((s) => (s === "modified" ? "name" : "modified"))}
            className="flex items-center justify-end gap-1 font-medium text-ink-muted hover:text-ink"
            title="Toggle sort"
          >
            <ArrowUpDown size={13} />
            {sort === "modified" ? "Last modified" : "Name A–Z"}
          </button>
          <div />
        </div>

        {visible.map((p) => (
          <Link
            key={p.id}
            href={`/projects/${p.id}`}
            className="group grid grid-cols-[minmax(0,3fr)_minmax(0,1fr)_minmax(0,1fr)_40px] items-center border-b border-line px-1 py-3 hover:bg-hover"
          >
            <div className="flex min-w-0 items-center gap-3">
              <ProjectIcon color={p.color} size={26} />
              <div className="min-w-0">
                <div className="truncate text-[16px]">{p.name}</div>
                <div className="text-[13px] text-ink-muted">
                  {p.openTasks} open
                </div>
              </div>
            </div>
            <div className="text-ink-muted">
              {p.totalTasks - p.openTasks}/{p.totalTasks} done
            </div>
            <div className="text-right text-ink-muted">{formatRelative(p.updatedAt)}</div>
            <div className="flex justify-end opacity-0 group-hover:opacity-100 focus-within:opacity-100">
              <Menu
                label={`Actions for ${p.name}`}
                align="right"
                triggerClassName="rounded p-1 text-ink-muted hover:bg-line"
                trigger={<MoreHorizontal size={18} />}
                items={[
                  {
                    label: "Rename",
                    icon: <Pencil size={14} />,
                    onSelect: () => setDialog({ project: { id: p.id, name: p.name, color: p.color } }),
                  },
                  { label: "Delete project", icon: <Trash2 size={14} />, danger: true, onSelect: () => remove(p) },
                ]}
              />
            </div>
          </Link>
        ))}

        {visible.length === 0 && (
          <div className="py-16 text-center text-ink-muted">
            {projects.length === 0 ? (
              <>
                <p className="mb-3">No projects yet.</p>
                <button
                  type="button"
                  onClick={() => setDialog({})}
                  className="h-9 rounded-md bg-primary px-4 text-white hover:bg-primary-hover"
                >
                  Create your first project
                </button>
              </>
            ) : (
              <p>No projects match “{query}”.</p>
            )}
          </div>
        )}
      </div>

      {dialog && <ProjectDialog project={dialog.project} onClose={() => setDialog(null)} />}
    </div>
  );
}
