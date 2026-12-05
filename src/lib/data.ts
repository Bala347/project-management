/**
 * Shared data layer. Used by both the Next.js server actions and the MCP server.
 */
import { and, arrayContains, asc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import { db } from "../db";
import {
  comments,
  projects,
  tasks,
  testCases,
  testCategories,
  type Comment,
  type Project,
  type Task,
  type TestCategory,
} from "../db/schema";
import { COLOR_NAMES } from "./constants";
import {
  commentBody,
  projectInput,
  projectUpdate,
  taskFilter,
  taskInput,
  testCaseFilter,
  testCaseInput,
  testCaseUpdate,
  testCategoryName,
  taskUpdate,
  type ProjectInput,
  type ProjectUpdate,
  type TaskFilter,
  type TaskInput,
  type TaskUpdate,
  type TestCaseFilter,
  type TestCaseInput,
  type TestCaseUpdate,
} from "./validation";

export type ProjectWithCounts = Project & { totalTasks: number; openTasks: number };

// ---------- Projects ----------

export async function listProjects(): Promise<ProjectWithCounts[]> {
  const rows = await db()
    .select({
      project: projects,
      totalTasks: sql<number>`count(${tasks.id})::int`,
      openTasks: sql<number>`(count(${tasks.id}) filter (where ${tasks.status} <> 'completed'))::int`,
    })
    .from(projects)
    .leftJoin(tasks, eq(tasks.projectId, projects.id))
    .groupBy(projects.id)
    .orderBy(asc(projects.createdAt));
  return rows.map((r) => ({ ...r.project, totalTasks: r.totalTasks, openTasks: r.openTasks }));
}

export async function getProject(id: string): Promise<Project | null> {
  const [row] = await db().select().from(projects).where(eq(projects.id, id));
  return row ?? null;
}

export async function createProject(input: ProjectInput): Promise<Project> {
  const data = projectInput.parse(input);
  let color = data.color;
  if (!color) {
    const [{ n }] = await db().select({ n: sql<number>`count(*)::int` }).from(projects);
    color = COLOR_NAMES[n % COLOR_NAMES.length];
  }
  const [row] = await db().insert(projects).values({ name: data.name, color }).returning();
  return row;
}

export async function updateProject(id: string, input: ProjectUpdate): Promise<Project> {
  const data = projectUpdate.parse(input);
  const [row] = await db()
    .update(projects)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(projects.id, id))
    .returning();
  if (!row) throw new Error(`Project ${id} not found`);
  return row;
}

export async function deleteProject(id: string): Promise<{ id: string }> {
  const [row] = await db().delete(projects).where(eq(projects.id, id)).returning({ id: projects.id });
  if (!row) throw new Error(`Project ${id} not found`);
  return row;
}

async function touchProject(id: string) {
  await db().update(projects).set({ updatedAt: new Date() }).where(eq(projects.id, id));
}

// ---------- Tasks ----------

export type TaskWithCounts = Task & {
  subtaskCount: number;
  completedSubtaskCount: number;
  commentCount: number;
};

export async function listTasks(filter: TaskFilter = {}): Promise<TaskWithCounts[]> {
  const f = taskFilter.parse(filter);
  const conds = [];
  if (f.projectId) conds.push(eq(tasks.projectId, f.projectId));
  if (f.parentTaskId) conds.push(eq(tasks.parentTaskId, f.parentTaskId));
  if (f.status) conds.push(eq(tasks.status, f.status));
  if (f.tag) conds.push(arrayContains(tasks.tags, [f.tag.trim().toLowerCase()]));
  if (f.search?.trim()) {
    const q = `%${f.search.trim()}%`;
    conds.push(or(ilike(tasks.title, q), ilike(tasks.description, q))!);
  }
  // Drizzle leaves columns unqualified in single-table queries, so name the outer row explicitly.
  const outerId = sql.raw(`"tasks"."id"`);
  const rows = await db()
    .select({
      task: tasks,
      subtaskCount: sql<number>`(select count(*)::int from tasks s where s.parent_task_id = ${outerId})`,
      completedSubtaskCount: sql<number>`(select count(*)::int from tasks s where s.parent_task_id = ${outerId} and s.status = 'completed')`,
      commentCount: sql<number>`(select count(*)::int from comments c where c.task_id = ${outerId})`,
    })
    .from(tasks)
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(asc(tasks.createdAt));
  return rows.map((r) => ({
    ...r.task,
    subtaskCount: r.subtaskCount,
    completedSubtaskCount: r.completedSubtaskCount,
    commentCount: r.commentCount,
  }));
}

export async function getTask(id: string): Promise<Task | null> {
  const [row] = await db().select().from(tasks).where(eq(tasks.id, id));
  return row ?? null;
}

async function subtasksOf(parentTaskId: string): Promise<Task[]> {
  return db().select().from(tasks).where(eq(tasks.parentTaskId, parentTaskId)).orderBy(asc(tasks.createdAt));
}

/** The Parent Task a Subtask may hang off, checked against the one-level and same-project rules. */
async function requireParent(parentTaskId: string, projectId: string | undefined): Promise<Task> {
  const parent = await getTask(parentTaskId);
  if (!parent) throw new Error(`Parent task ${parentTaskId} not found`);
  if (parent.parentTaskId) throw new Error("Subtasks can only be one level deep: a Subtask cannot have Subtasks");
  if (projectId && projectId !== parent.projectId) {
    throw new Error("A Subtask must be in the same project as its Parent Task");
  }
  return parent;
}

export async function createTask(input: TaskInput): Promise<Task> {
  const data = taskInput.parse(input);
  let projectId = data.projectId;
  if (data.parentTaskId) projectId = (await requireParent(data.parentTaskId, projectId)).projectId;
  if (!projectId || !(await getProject(projectId))) throw new Error(`Project ${projectId} not found`);
  const [row] = await db().insert(tasks).values({ ...data, projectId }).returning();
  await touchProject(projectId);
  return row;
}

export async function updateTask(id: string, input: TaskUpdate): Promise<Task> {
  const data = taskUpdate.parse(input);
  if (data.projectId && !(await getProject(data.projectId))) {
    throw new Error(`Project ${data.projectId} not found`);
  }
  const before = await getTask(id);
  if (!before) throw new Error(`Task ${id} not found`);
  const keepsParent = data.parentTaskId === undefined && before.parentTaskId !== null;
  if (keepsParent && data.projectId && data.projectId !== before.projectId) {
    throw new Error("A Subtask's project cannot be changed on its own: it moves with its parent");
  }
  if (data.parentTaskId) {
    if (data.parentTaskId === id) throw new Error("A task cannot be its own parent");
    await requireParent(data.parentTaskId, data.projectId ?? before.projectId);
    if ((await subtasksOf(id)).length > 0) {
      throw new Error("This task has Subtasks, so it cannot become a Subtask (only one level is allowed)");
    }
  }
  const [row] = await db()
    .update(tasks)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(tasks.id, id))
    .returning();
  if (before.projectId !== row.projectId) {
    // Subtasks always live in their Parent Task's project.
    await db()
      .update(tasks)
      .set({ projectId: row.projectId, updatedAt: new Date() })
      .where(eq(tasks.parentTaskId, id));
    await touchProject(before.projectId);
  }
  await touchProject(row.projectId);
  return row;
}

export async function deleteTask(id: string): Promise<{ id: string }> {
  const [row] = await db().delete(tasks).where(eq(tasks.id, id)).returning();
  if (!row) throw new Error(`Task ${id} not found`);
  await touchProject(row.projectId);
  return { id: row.id };
}

export async function listTags(): Promise<string[]> {
  const rows = await db()
    .selectDistinct({ tag: sql<string>`unnest(${tasks.tags})` })
    .from(tasks)
    .orderBy(sql`1`);
  return rows.map((r) => r.tag);
}

// ---------- Comments ----------

export async function addComment(taskId: string, body: string): Promise<Comment> {
  const text = commentBody.parse(body);
  if (!(await getTask(taskId))) throw new Error(`Task ${taskId} not found`);
  const [row] = await db().insert(comments).values({ taskId, body: text }).returning();
  return row;
}

export async function listComments(taskId: string): Promise<Comment[]> {
  return db().select().from(comments).where(eq(comments.taskId, taskId)).orderBy(asc(comments.createdAt));
}

export async function updateComment(id: string, body: string): Promise<Comment> {
  const text = commentBody.parse(body);
  const [row] = await db()
    .update(comments)
    .set({ body: text, editedAt: new Date() })
    .where(eq(comments.id, id))
    .returning();
  if (!row) throw new Error(`Comment ${id} not found`);
  return row;
}

export async function deleteComment(id: string): Promise<{ id: string }> {
  const [row] = await db().delete(comments).where(eq(comments.id, id)).returning({ id: comments.id });
  if (!row) throw new Error(`Comment ${id} not found`);
  return row;
}

// ---------- Test cases ----------

/** A Test Case with its category resolved to a name (null = Uncategorized). `code` is e.g. "TC-7". */
export type TestCaseView = {
  id: string;
  projectId: string;
  number: number;
  code: string;
  title: string;
  description: string;
  category: string | null;
  createdAt: Date;
  updatedAt: Date;
};

function toView(row: typeof testCases.$inferSelect, category: string | null): TestCaseView {
  return {
    id: row.id,
    projectId: row.projectId,
    number: row.number,
    code: `TC-${row.number}`,
    title: row.title,
    description: row.description,
    category,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

async function requireProject(id: string) {
  if (!(await getProject(id))) throw new Error(`Project ${id} not found`);
}

/** The id of the project's category with this name, creating it if needed. Empty name = Uncategorized (null). */
async function resolveCategory(projectId: string, name: string | null | undefined): Promise<string | null> {
  const n = name?.trim();
  if (!n) return null;
  const [found] = await db()
    .select()
    .from(testCategories)
    .where(and(eq(testCategories.projectId, projectId), ilike(testCategories.name, n.replace(/[\\%_]/g, "\\$&"))));
  if (found) return found.id;
  const [row] = await db().insert(testCategories).values({ projectId, name: n }).returning();
  return row.id;
}

export async function listTestCategories(projectId: string): Promise<TestCategory[]> {
  return db().select().from(testCategories).where(eq(testCategories.projectId, projectId)).orderBy(asc(testCategories.createdAt));
}

export async function createTestCategory(projectId: string, name: string): Promise<TestCategory> {
  const n = testCategoryName.parse(name);
  await requireProject(projectId);
  const id = await resolveCategory(projectId, n);
  const [row] = await db().select().from(testCategories).where(eq(testCategories.id, id!));
  return row;
}

export async function renameTestCategory(id: string, name: string): Promise<TestCategory> {
  const n = testCategoryName.parse(name);
  const [row] = await db().update(testCategories).set({ name: n }).where(eq(testCategories.id, id)).returning();
  if (!row) throw new Error(`Test category ${id} not found`);
  return row;
}

/** Its test cases become Uncategorized (the foreign key sets them to null). */
export async function deleteTestCategory(id: string): Promise<{ id: string }> {
  const [row] = await db().delete(testCategories).where(eq(testCategories.id, id)).returning({ id: testCategories.id });
  if (!row) throw new Error(`Test category ${id} not found`);
  return row;
}

export async function listTestCases(filter: TestCaseFilter): Promise<TestCaseView[]> {
  const f = testCaseFilter.parse(filter);
  const conds = [eq(testCases.projectId, f.projectId)];
  if (f.category !== undefined) {
    conds.push(f.category.trim() === "" ? isNull(testCases.categoryId) : sql`lower(${testCategories.name}) = ${f.category.trim().toLowerCase()}`);
  }
  if (f.search?.trim()) {
    const q = `%${f.search.trim()}%`;
    conds.push(or(ilike(testCases.title, q), ilike(testCases.description, q))!);
  }
  const rows = await db()
    .select({ tc: testCases, category: testCategories.name })
    .from(testCases)
    .leftJoin(testCategories, eq(testCategories.id, testCases.categoryId))
    .where(and(...conds))
    .orderBy(asc(testCases.number));
  return rows.map((r) => toView(r.tc, r.category));
}

async function getTestCaseView(id: string): Promise<TestCaseView> {
  const [r] = await db()
    .select({ tc: testCases, category: testCategories.name })
    .from(testCases)
    .leftJoin(testCategories, eq(testCategories.id, testCases.categoryId))
    .where(eq(testCases.id, id));
  if (!r) throw new Error(`Test case ${id} not found`);
  return toView(r.tc, r.category);
}

export async function createTestCase(input: TestCaseInput): Promise<TestCaseView> {
  const data = testCaseInput.parse(input);
  await requireProject(data.projectId);
  const categoryId = await resolveCategory(data.projectId, data.category);
  const [{ next }] = await db()
    .select({ next: sql<number>`coalesce(max(${testCases.number}), 0)::int + 1` })
    .from(testCases)
    .where(eq(testCases.projectId, data.projectId));
  const [row] = await db()
    .insert(testCases)
    .values({ projectId: data.projectId, number: next, categoryId, title: data.title, description: data.description ?? "" })
    .returning();
  return getTestCaseView(row.id);
}

/** Creates in order, so numbers follow the array order. Validates everything first so a bad item adds nothing. */
export async function createTestCases(projectId: string, items: Omit<TestCaseInput, "projectId">[]): Promise<TestCaseView[]> {
  if (!items.length) throw new Error("Provide at least one test case");
  if (items.length > 100) throw new Error("At most 100 test cases per call");
  for (const it of items) testCaseInput.parse({ ...it, projectId });
  const out: TestCaseView[] = [];
  for (const it of items) out.push(await createTestCase({ ...it, projectId }));
  return out;
}

export async function updateTestCase(id: string, input: TestCaseUpdate): Promise<TestCaseView> {
  const data = testCaseUpdate.parse(input);
  const [before] = await db().select().from(testCases).where(eq(testCases.id, id));
  if (!before) throw new Error(`Test case ${id} not found`);
  const patch: Partial<typeof testCases.$inferInsert> = { updatedAt: new Date() };
  if (data.title !== undefined) patch.title = data.title;
  if (data.description !== undefined) patch.description = data.description;
  if (data.category !== undefined) patch.categoryId = await resolveCategory(before.projectId, data.category);
  await db().update(testCases).set(patch).where(eq(testCases.id, id));
  return getTestCaseView(id);
}

export async function deleteTestCase(id: string): Promise<{ id: string }> {
  const [row] = await db().delete(testCases).where(eq(testCases.id, id)).returning({ id: testCases.id });
  if (!row) throw new Error(`Test case ${id} not found`);
  return row;
}
