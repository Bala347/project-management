import { z } from "zod";
import { COLOR_NAMES, STATUSES } from "./constants";

export const statusSchema = z.enum(STATUSES);
const tagsSchema = z
  .array(z.string())
  .transform((tags) => [...new Set(tags.map((t) => t.trim().toLowerCase()).filter(Boolean))]);

export const projectInput = z.object({
  name: z.string().trim().min(1, "Project name is required").max(200),
  color: z.enum(COLOR_NAMES as [string, ...string[]]).optional(),
});

export const projectUpdate = projectInput.partial();

export const taskInput = z.object({
  /** Optional for a Subtask: it always takes its Parent Task's project. */
  projectId: z.string().uuid().optional(),
  parentTaskId: z.string().uuid().optional(),
  title: z.string().trim().min(1, "Task title is required").max(500),
  description: z.string().max(20000).optional(),
  status: statusSchema.optional(),
  tags: tagsSchema.optional(),
}).refine((t) => t.projectId || t.parentTaskId, { message: "A task needs a project or a parent task", path: ["projectId"] });

export const taskUpdate = z.object({
  projectId: z.string().uuid().optional(),
  /** A Parent Task's id makes this a Subtask; null makes it a Top-level Task. */
  parentTaskId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(1).max(500).optional(),
  description: z.string().max(20000).optional(),
  status: statusSchema.optional(),
  tags: tagsSchema.optional(),
});

export const taskFilter = z.object({
  projectId: z.string().uuid().optional(),
  parentTaskId: z.string().uuid().optional(),
  status: statusSchema.optional(),
  tag: z.string().optional(),
  search: z.string().optional(),
});

export const commentBody = z.string().trim().min(1, "Comment cannot be empty").max(20000, "Comment cannot be longer than 20,000 characters");

const categoryName = z.string().trim().min(1, "Category name is required").max(100);

export const testCaseInput = z.object({
  projectId: z.string().uuid(),
  title: z.string().trim().min(1, "Test case title is required").max(500),
  description: z.string().max(20000).optional(),
  /** Category name; created if the project doesn't have it. Empty or null = Uncategorized. */
  category: z.string().trim().max(100).nullable().optional(),
});

export const testCaseUpdate = testCaseInput.omit({ projectId: true }).partial();

export const testCaseFilter = z.object({
  projectId: z.string().uuid(),
  category: z.string().optional(),
  search: z.string().optional(),
});

export const testCategoryName = categoryName;

export type ProjectInput = z.input<typeof projectInput>;
export type ProjectUpdate = z.input<typeof projectUpdate>;
export type TaskInput = z.input<typeof taskInput>;
export type TaskUpdate = z.input<typeof taskUpdate>;
export type TaskFilter = z.input<typeof taskFilter>;
export type TestCaseInput = z.input<typeof testCaseInput>;
export type TestCaseUpdate = z.input<typeof testCaseUpdate>;
export type TestCaseFilter = z.input<typeof testCaseFilter>;
