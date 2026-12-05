"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, Pencil, Plus, RotateCcw, Search, Trash2 } from "lucide-react";
import {
  createTestCaseAction,
  deleteProjectAction,
  deleteTestCaseAction,
  deleteTestCategoryAction,
  renameTestCategoryAction,
  updateTestCaseAction,
} from "@/app/actions";
import type { Project, TestCategory } from "@/db/schema";
import type { TestCaseView } from "@/lib/data";
import { Menu } from "./Menu";
import { ProjectIcon } from "./ProjectIcon";

type Result = "passed" | "failed";
const RESULTS: { value: Result | null; label: string }[] = [
  { value: "passed", label: "Passed" },
  { value: "failed", label: "Failed" },
  { value: null, label: "Not run" },
];
const DOT: Record<string, string> = { passed: "bg-done", failed: "bg-danger", none: "bg-ink-faint" };

function showError(e: unknown) {
  alert(e instanceof Error ? e.message : "Something went wrong");
}

/** Manual results live only in this browser (localStorage), per project. They are never sent to the database. */
function useResults(projectId: string) {
  const key = `test-results:${projectId}`;
  const [results, setResults] = useState<Record<string, Result>>({});
  useEffect(() => {
    try {
      setResults(JSON.parse(localStorage.getItem(key) ?? "{}"));
    } catch {
      setResults({});
    }
  }, [key]);
  const save = (next: Record<string, Result>) => {
    setResults(next);
    localStorage.setItem(key, JSON.stringify(next));
  };
  return {
    results,
    set: (id: string, r: Result | null) => {
      const next = { ...results };
      if (r) next[id] = r;
      else delete next[id];
      save(next);
    },
    reset: () => save({}),
  };
}

export function TestCasesView({
  project,
  cases,
  categories,
}: {
  project: Project;
  cases: TestCaseView[];
  categories: TestCategory[];
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const { results, set, reset } = useResults(project.id);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState(""); // "" = all, "__none" = uncategorized, else a category name
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [newTitle, setNewTitle] = useState("");

  const run = (fn: () => Promise<unknown>) =>
    startTransition(async () => {
      try {
        await fn();
      } catch (e) {
        showError(e);
      }
    });

  const counts = useMemo(() => {
    let passed = 0, failed = 0;
    for (const c of cases) {
      if (results[c.id] === "passed") passed++;
      else if (results[c.id] === "failed") failed++;
    }
    return { passed, failed, notRun: cases.length - passed - failed };
  }, [cases, results]);

  const q = search.trim().toLowerCase();
  const matches = (c: TestCaseView) =>
    !q || c.title.toLowerCase().includes(q) || c.description.toLowerCase().includes(q) || c.code.toLowerCase().includes(q);
  const groups: { label: string; category: TestCategory | null; items: TestCaseView[] }[] = [
    ...categories.map((cat) => ({ label: cat.name, category: cat, items: cases.filter((c) => c.category === cat.name && matches(c)) })),
    { label: "Uncategorized", category: null, items: cases.filter((c) => c.category === null && matches(c)) },
  ].filter((g) => {
    if (filter === "__none") return g.category === null;
    if (filter) return g.label === filter;
    return g.items.length > 0 || (!q && g.category !== null);
  });

  function addCase() {
    const title = newTitle.trim();
    if (!title) return setAdding(false);
    setNewTitle("");
    run(async () => {
      await createTestCaseAction({
        projectId: project.id,
        title,
        category: filter && filter !== "__none" ? filter : null,
      });
    });
  }

  function resetAll() {
    if (confirm("Reset every test case in this project to Not run?")) reset();
  }

  async function deleteProject() {
    if (!confirm(`Delete "${project.name}" and everything in it? This can't be undone.`)) return;
    try {
      await deleteProjectAction(project.id);
      router.push("/projects");
    } catch (e) {
      showError(e);
    }
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <header className="border-b border-line px-6 pt-3">
        <div className="flex items-center gap-2">
          <ProjectIcon color={project.color} size={34} />
          <h1 className="px-1 text-[22px] font-medium">{project.name}</h1>
          <Menu
            label="Project actions"
            triggerClassName="rounded p-1 text-ink-muted hover:bg-hover hover:text-ink"
            trigger={<ChevronDown size={18} />}
            items={[{ label: "Delete project", icon: <Trash2 size={14} />, danger: true, onSelect: deleteProject }]}
          />
        </div>
        <div className="mt-1 flex">
          <Link
            href={`/projects/${project.id}`}
            className="rounded-t-md px-2.5 py-1.5 text-[15px] text-ink-muted hover:bg-hover hover:text-ink"
          >
            List
          </Link>
          <span className="rounded-t-md border-b-2 border-primary bg-selected px-2.5 py-1.5 text-[15px] text-primary">
            Tests
          </span>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-3 px-6 py-3 text-[14px]">
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="flex h-8 items-center gap-1.5 rounded-md border border-line-strong px-3 hover:bg-hover"
        >
          <Plus size={16} />
          Add test case
        </button>
        <span className="text-ink-muted">
          {counts.passed} passed · {counts.failed} failed · {counts.notRun} not run
        </span>
        <div className="ml-auto flex items-center gap-2">
          <div className="flex h-8 items-center gap-1.5 rounded-md border border-line-strong px-2 focus-within:border-primary">
            <Search size={15} className="text-ink-muted" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search test cases"
              aria-label="Search test cases"
              className="w-48 bg-transparent outline-none"
            />
          </div>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            aria-label="Filter by category"
            className="h-8 rounded-md border border-line-strong bg-white px-2"
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
            <option value="__none">Uncategorized</option>
          </select>
          <button
            type="button"
            onClick={resetAll}
            className="flex h-8 items-center gap-1.5 rounded-md px-2.5 text-ink-muted hover:bg-hover hover:text-ink"
          >
            <RotateCcw size={14} />
            Reset all to Not run
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 pb-16">
        {adding && (
          <input
            autoFocus
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            onBlur={addCase}
            onKeyDown={(e) => {
              if (e.key === "Enter") addCase();
              if (e.key === "Escape") {
                setNewTitle("");
                setAdding(false);
              }
            }}
            placeholder="Test case title, then Enter"
            aria-label="New test case title"
            className="mb-3 h-9 w-full rounded-md border border-primary px-3 outline-none"
          />
        )}

        {cases.length === 0 && !adding ? (
          <div className="py-20 text-center text-ink-muted">
            <p className="mb-4">No test cases yet. Add one, or ask your AI client to add them over MCP.</p>
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="rounded-md bg-primary px-3.5 py-2 text-white hover:bg-primary-hover"
            >
              Create your first test case
            </button>
          </div>
        ) : (
          groups.map((g) => {
            const shut = closed.has(g.label);
            return (
              <section key={g.label} className="mb-5">
                <div className="flex items-center border-b border-line">
                  <button
                    type="button"
                    aria-expanded={!shut}
                    onClick={() =>
                      setClosed((s) => {
                        const n = new Set(s);
                        n.has(g.label) ? n.delete(g.label) : n.add(g.label);
                        return n;
                      })
                    }
                    className="flex flex-1 items-center gap-2 py-2 text-left font-medium"
                  >
                    <ChevronDown size={16} className={`text-ink-muted transition ${shut ? "-rotate-90" : ""}`} />
                    {g.label}
                    <span className="font-normal text-ink-faint">({g.items.length})</span>
                  </button>
                  {g.category && (
                    <Menu
                      label={`Actions for ${g.label}`}
                      align="right"
                      triggerClassName="rounded p-1 text-ink-muted hover:bg-hover hover:text-ink"
                      trigger={<Pencil size={14} />}
                      items={[
                        {
                          label: "Rename category",
                          icon: <Pencil size={14} />,
                          onSelect: () => {
                            const name = prompt("Rename category", g.label)?.trim();
                            if (name && name !== g.label) run(() => renameTestCategoryAction(g.category!.id, name));
                          },
                        },
                        {
                          label: "Delete category",
                          icon: <Trash2 size={14} />,
                          danger: true,
                          onSelect: () => {
                            if (confirm(`Delete category "${g.label}"? Its test cases become Uncategorized.`))
                              run(() => deleteTestCategoryAction(g.category!.id));
                          },
                        },
                      ]}
                    />
                  )}
                </div>
                {!shut &&
                  g.items.map((c) => (
                    <CaseRow
                      key={c.id}
                      c={c}
                      result={results[c.id] ?? null}
                      categories={categories}
                      open={openId === c.id}
                      onToggle={() => setOpenId(openId === c.id ? null : c.id)}
                      onResult={(r) => set(c.id, r)}
                      onSave={(patch) => run(() => updateTestCaseAction(c.id, patch))}
                      onDelete={() => {
                        if (!confirm(`Delete ${c.code} "${c.title}"? This can't be undone.`)) return;
                        setOpenId(null);
                        run(() => deleteTestCaseAction(c.id));
                      }}
                    />
                  ))}
              </section>
            );
          })
        )}
        {cases.length > 0 && groups.every((g) => g.items.length === 0) && q && (
          <p className="py-16 text-center text-ink-muted">No test cases match your search.</p>
        )}
      </div>
    </div>
  );
}

function CaseRow({
  c,
  result,
  categories,
  open,
  onToggle,
  onResult,
  onSave,
  onDelete,
}: {
  c: TestCaseView;
  result: Result | null;
  categories: TestCategory[];
  open: boolean;
  onToggle: () => void;
  onResult: (r: Result | null) => void;
  onSave: (patch: { title?: string; description?: string; category?: string | null }) => void;
  onDelete: () => void;
}) {
  const [title, setTitle] = useState(c.title);
  const [description, setDescription] = useState(c.description);
  useEffect(() => setTitle(c.title), [c.title]);
  useEffect(() => setDescription(c.description), [c.description]);

  const label = result === "passed" ? "Passed" : result === "failed" ? "Failed" : "Not run";
  return (
    <div className="border-b border-line">
      <div
        role="button"
        tabIndex={0}
        onClick={onToggle}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && e.target === e.currentTarget && (e.preventDefault(), onToggle())}
        className="flex cursor-pointer items-center gap-4 px-2 py-2.5 hover:bg-hover"
      >
        <span className="w-14 flex-none text-[13px] text-ink-faint">{c.code}</span>
        <span className="min-w-0 flex-1 truncate">{c.title}</span>
        <Menu
          label={`Result for ${c.code}: ${label}`}
          align="right"
          triggerClassName="flex w-24 items-center gap-2 rounded-md border border-transparent px-2 py-0.5 text-[13px] text-ink-muted hover:border-line-strong hover:text-ink"
          trigger={
            <>
              <span className={`h-[7px] w-[7px] rounded-full ${DOT[result ?? "none"]}`} />
              {label}
            </>
          }
          items={RESULTS.map((r) => ({ label: r.label, onSelect: () => onResult(r.value) }))}
        />
        <Menu
          label={`Category for ${c.code}`}
          align="right"
          triggerClassName="rounded-md border border-transparent px-2 py-0.5 text-[13px] text-ink-muted hover:border-line-strong hover:text-ink"
          trigger={<>{c.category ?? "Category"} ▾</>}
          items={[
            ...categories.map((cat) => ({ label: cat.name, onSelect: () => onSave({ category: cat.name }) })),
            { label: "Uncategorized", onSelect: () => onSave({ category: null }) },
            {
              label: "New category…",
              icon: <Plus size={14} />,
              onSelect: () => {
                const name = prompt("New category name")?.trim();
                if (name) onSave({ category: name });
              },
            },
          ]}
        />
      </div>
      {open && (
        <div className="space-y-3 bg-hover px-2 pb-4 pt-3">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => title.trim() && title.trim() !== c.title ? onSave({ title }) : setTitle(c.title)}
            aria-label="Title"
            className="w-full rounded-md border border-transparent bg-transparent px-2 py-1 font-medium outline-none hover:border-line-strong focus:border-primary focus:bg-white"
          />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            onBlur={() => description !== c.description && onSave({ description })}
            placeholder="Steps and expected result"
            aria-label="Description"
            rows={Math.min(12, Math.max(3, description.split("\n").length + 1))}
            className="w-full resize-y whitespace-pre-wrap rounded-md border border-line-strong bg-white px-2 py-1.5 text-ink-muted outline-none focus:border-primary"
          />
          <button
            type="button"
            onClick={onDelete}
            className="flex items-center gap-1.5 text-[13px] text-danger hover:underline"
          >
            <Trash2 size={13} />
            Delete test case
          </button>
        </div>
      )}
    </div>
  );
}
