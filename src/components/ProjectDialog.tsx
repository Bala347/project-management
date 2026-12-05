"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { createProjectAction, updateProjectAction } from "@/app/actions";
import { COLOR_NAMES, PROJECT_COLORS } from "@/lib/constants";
import { ProjectIcon } from "./ProjectIcon";

export type DialogProject = { id: string; name: string; color: string };

/** Create (no `project`) or rename/recolor (`project` given). */
export function ProjectDialog({ project, onClose }: { project?: DialogProject; onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(project?.name ?? "");
  const [color, setColor] = useState(project?.color ?? COLOR_NAMES[0]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError("Project name is required");
    startTransition(async () => {
      try {
        if (project) {
          await updateProjectAction(project.id, { name, color });
          onClose();
        } else {
          const p = await createProjectAction({ name, color });
          onClose();
          router.push(`/projects/${p.id}`);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong");
      }
    });
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center bg-black/40 pt-[15vh]"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <form onSubmit={submit} className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-medium">{project ? "Edit project" : "New project"}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded p-1 text-ink-muted hover:bg-hover">
            <X size={18} />
          </button>
        </div>

        <label className="mb-1 block text-[13px] text-ink-muted" htmlFor="project-name">
          Project name
        </label>
        <div className="mb-4 flex items-center gap-2">
          <ProjectIcon color={color} size={34} />
          <input
            id="project-name"
            ref={inputRef}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
            className="h-9 flex-1 rounded-md border border-line-strong px-3 outline-none focus:border-primary"
            placeholder="e.g. Image Mapping Tool"
          />
        </div>

        <div className="mb-1 text-[13px] text-ink-muted">Color</div>
        <div className="mb-5 flex flex-wrap gap-2">
          {COLOR_NAMES.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={c}
              onClick={() => setColor(c)}
              className={`h-7 w-7 rounded-md ring-offset-2 ${color === c ? "ring-2 ring-primary" : ""}`}
              style={{ background: PROJECT_COLORS[c][0] }}
            />
          ))}
        </div>

        {error && <p className="mb-3 text-[13px] text-danger">{error}</p>}

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="h-9 rounded-md border border-line-strong px-4 hover:bg-hover">
            Cancel
          </button>
          <button
            type="submit"
            disabled={pending}
            className="h-9 rounded-md bg-primary px-4 text-white hover:bg-primary-hover disabled:opacity-60"
          >
            {pending ? "Saving…" : project ? "Save" : "Create project"}
          </button>
        </div>
      </form>
    </div>
  );
}
