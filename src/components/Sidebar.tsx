"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ChevronDown, ClipboardList, Plus } from "lucide-react";
import type { ProjectWithCounts } from "@/lib/data";
import { ProjectIcon } from "./ProjectIcon";
import { ProjectDialog } from "./ProjectDialog";

export function Sidebar({ projects }: { projects: ProjectWithCounts[] }) {
  const pathname = usePathname();
  const [creating, setCreating] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const item = (active: boolean) =>
    `flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[15px] text-sidebar-text ${
      active ? "bg-sidebar-active" : "hover:bg-sidebar-hover"
    }`;

  return (
    <aside className="flex w-[226px] shrink-0 flex-col bg-sidebar px-1.5 pt-1.5 text-sidebar-text">
      <div className="px-2.5 pb-2 pt-1 text-[13px] font-medium text-sidebar-muted">Work</div>

      <nav className="space-y-0.5">
        <Link href="/projects" className={item(pathname === "/projects")}>
          <ClipboardList size={18} strokeWidth={1.6} />
          Projects
        </Link>
      </nav>

      <div className="mx-2.5 my-3 border-t border-sidebar-active" />

      <div className="group flex items-center justify-between px-1.5 py-1">
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="flex items-center gap-1.5 text-[14px] text-sidebar-muted hover:text-sidebar-text"
        >
          <ChevronDown size={16} className={collapsed ? "-rotate-90 transition" : "transition"} fill="currentColor" />
          Work
        </button>
        <button
          type="button"
          aria-label="Create project"
          onClick={() => setCreating(true)}
          className="rounded p-0.5 text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-text"
        >
          <Plus size={18} />
        </button>
      </div>

      {!collapsed && (
        <nav className="mt-0.5 min-h-0 flex-1 space-y-0.5 overflow-y-auto pb-4">
          {projects.map((p) => (
            <Link key={p.id} href={`/projects/${p.id}`} className={item(pathname === `/projects/${p.id}`)}>
              <ProjectIcon color={p.color} size={20} />
              <span className="truncate">{p.name}</span>
            </Link>
          ))}
          {projects.length === 0 && <p className="px-2.5 py-1 text-[13px] text-sidebar-muted">No projects yet</p>}
        </nav>
      )}

      {creating && <ProjectDialog onClose={() => setCreating(false)} />}
    </aside>
  );
}
