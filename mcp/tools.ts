/**
 * The MCP tools for projects, tasks, comments and test cases, on a server that is not yet connected to a transport.
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import * as data from "../src/lib/data";
import { STATUSES } from "../src/lib/constants";

const status = z.enum(STATUSES).describe("Task status: todo | in_progress | completed");

function ok(value: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }] };
}

async function run(fn: () => Promise<unknown>) {
  try {
    return ok(await fn());
  } catch (e) {
    const msg = e instanceof z.ZodError ? e.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") : String(e instanceof Error ? e.message : e);
    return { content: [{ type: "text" as const, text: `Error: ${msg}` }], isError: true };
  }
}

export function createServer(): McpServer {
  const server = new McpServer({ name: "project-management", version: "0.1.0" });

  // ---------- Projects ----------

  server.registerTool(
    "list_projects",
    {
      description: "List all projects with their task counts (total and open).",
      annotations: { readOnlyHint: true },
    },
    () => run(() => data.listProjects()),
  );

  server.registerTool(
    "create_project",
    {
      description: "Create a new project.",
      inputSchema: { name: z.string().describe("Project name") },
    },
    ({ name }) => run(() => data.createProject({ name })),
  );

  server.registerTool(
    "edit_project",
    {
      description: "Rename a project.",
      inputSchema: {
        project_id: z.string().describe("Project id (uuid)"),
        name: z.string().describe("New project name"),
      },
    },
    ({ project_id, name }) => run(() => data.updateProject(project_id, { name })),
  );

  server.registerTool(
    "delete_project",
    {
      description: "Permanently delete a project AND all of its tasks.",
      inputSchema: { project_id: z.string().describe("Project id (uuid)") },
      annotations: { destructiveHint: true },
    },
    ({ project_id }) => run(() => data.deleteProject(project_id)),
  );

  // ---------- Tasks ----------

  server.registerTool(
    "list_tasks",
    {
      description:
        "List tasks, Subtasks included, oldest first. Each task has parentTaskId (null for a top-level task), subtaskCount, completedSubtaskCount and commentCount. All filters are optional and combined with AND. Without filters returns every task.",
      inputSchema: {
        project_id: z.string().optional().describe("Only tasks in this project"),
        parent_task_id: z.string().optional().describe("Only the Subtasks of this task"),
        status: status.optional(),
        tag: z.string().optional().describe("Only tasks that have this tag"),
        search: z.string().optional().describe("Case-insensitive text match on title or description"),
      },
      annotations: { readOnlyHint: true },
    },
    ({ project_id, parent_task_id, status, tag, search }) =>
      run(() => data.listTasks({ projectId: project_id, parentTaskId: parent_task_id, status, tag, search })),
  );

  server.registerTool(
    "create_task",
    {
      description:
        "Create a task inside a project, or a Subtask under a parent task. Subtasks are one level deep only: the parent must be a top-level task, and the Subtask is always in its parent's project.",
      inputSchema: {
        project_id: z.string().optional().describe("Project id (uuid). Required unless parent_task_id is given."),
        parent_task_id: z.string().optional().describe("Make this a Subtask of this top-level task (uuid)"),
        title: z.string().describe("Short task title"),
        description: z.string().optional().describe("Longer description of the work"),
        status: status.optional().describe("Defaults to todo"),
        tags: z.array(z.string()).optional().describe("Tags, e.g. ['frontend','bug']"),
      },
    },
    ({ project_id, parent_task_id, title, description, status, tags }) =>
      run(() =>
        data.createTask({ projectId: project_id, parentTaskId: parent_task_id, title, description, status, tags }),
      ),
  );

  server.registerTool(
    "update_task",
    {
      description:
        "Update a task. Only the provided fields change. `tags` replaces the whole tag list. Pass project_id to move a top-level task (and its Subtasks) to another project; a Subtask can't change project on its own. Pass parent_task_id to make the task a Subtask of another top-level task in the same project, or null to make it top-level.",
      inputSchema: {
        task_id: z.string().describe("Task id (uuid)"),
        title: z.string().optional(),
        description: z.string().optional(),
        status: status.optional(),
        tags: z.array(z.string()).optional(),
        project_id: z.string().optional().describe("Move the task to this project"),
        parent_task_id: z.string().nullable().optional().describe("New parent task id (uuid), or null for top-level"),
      },
    },
    ({ task_id, project_id, parent_task_id, ...rest }) =>
      run(() => data.updateTask(task_id, { ...rest, projectId: project_id, parentTaskId: parent_task_id })),
  );

  server.registerTool(
    "delete_task",
    {
      description: "Permanently delete a task, with its comments. Deleting a parent task also deletes all of its Subtasks.",
      inputSchema: { task_id: z.string().describe("Task id (uuid)") },
      annotations: { destructiveHint: true },
    },
    ({ task_id }) => run(() => data.deleteTask(task_id)),
  );

  // ---------- Comments ----------

  server.registerTool(
    "list_comments",
    {
      description: "List a task's comments, oldest first. editedAt is set if the comment was edited.",
      inputSchema: { task_id: z.string().describe("Task id (uuid)") },
      annotations: { readOnlyHint: true },
    },
    ({ task_id }) => run(() => data.listComments(task_id)),
  );

  server.registerTool(
    "add_comment",
    {
      description: "Add a plain-text comment to a task (Subtasks included). Line breaks are kept.",
      inputSchema: {
        task_id: z.string().describe("Task id (uuid)"),
        body: z.string().describe("Comment text, up to 20,000 characters"),
      },
    },
    ({ task_id, body }) => run(() => data.addComment(task_id, body)),
  );

  server.registerTool(
    "update_comment",
    {
      description: "Replace a comment's text. The comment is marked as edited.",
      inputSchema: {
        comment_id: z.string().describe("Comment id (uuid)"),
        body: z.string().describe("New comment text"),
      },
    },
    ({ comment_id, body }) => run(() => data.updateComment(comment_id, body)),
  );

  server.registerTool(
    "delete_comment",
    {
      description: "Permanently delete a comment.",
      inputSchema: { comment_id: z.string().describe("Comment id (uuid)") },
      annotations: { destructiveHint: true },
    },
    ({ comment_id }) => run(() => data.deleteComment(comment_id)),
  );

  // ---------- Test cases ----------
  // A Test Case describes behaviour the project should have. Pass/fail is NOT stored: the human checks cases by hand in the app.

  const pid = z.string().describe("Project id (uuid)");
  const tcFields = {
    title: z.string().describe("Short test case title, e.g. 'Reject sign in with wrong password'"),
    description: z.string().optional().describe("Plain text: steps and expected result. Line breaks are kept."),
    category: z.string().nullable().optional().describe("Category name (created if new), e.g. 'Login'. Omit or null = Uncategorized."),
  };

  server.registerTool(
    "list_test_cases",
    {
      description:
        "List a project's test cases (what the app is meant to cover), ordered by number. Each has code (TC-n), title, description and category (null = Uncategorized). Call this before adding cases so you update existing ones instead of duplicating them. category filter: '' = Uncategorized only.",
      inputSchema: {
        project_id: pid,
        category: z.string().optional().describe("Only this category name ('' for Uncategorized)"),
        search: z.string().optional().describe("Case-insensitive text match on title or description"),
      },
      annotations: { readOnlyHint: true },
    },
    ({ project_id, category, search }) => run(() => data.listTestCases({ projectId: project_id, category, search })),
  );

  server.registerTool(
    "create_test_case",
    {
      description:
        "Add one test case to a project. When you build or change a feature, add or update the test cases that cover it. It starts unchecked: pass/fail is recorded by the human in the app, never by you.",
      inputSchema: { project_id: pid, ...tcFields },
    },
    ({ project_id, ...rest }) => run(() => data.createTestCase({ projectId: project_id, ...rest })),
  );

  server.registerTool(
    "create_test_cases",
    {
      description: "Add several test cases to a project in one call (max 100). Numbered in array order. All-or-nothing on validation errors.",
      inputSchema: { project_id: pid, test_cases: z.array(z.object(tcFields)).describe("The test cases to add") },
    },
    ({ project_id, test_cases }) => run(() => data.createTestCases(project_id, test_cases)),
  );

  server.registerTool(
    "update_test_case",
    {
      description: "Update a test case. Only provided fields change. category: a name (created if new) or null for Uncategorized.",
      inputSchema: {
        test_case_id: z.string().describe("Test case id (uuid)"),
        title: z.string().optional(),
        description: z.string().optional(),
        category: z.string().nullable().optional(),
      },
    },
    ({ test_case_id, ...rest }) => run(() => data.updateTestCase(test_case_id, rest)),
  );

  server.registerTool(
    "delete_test_case",
    {
      description: "Permanently delete a test case. Its TC number is not reused.",
      inputSchema: { test_case_id: z.string().describe("Test case id (uuid)") },
      annotations: { destructiveHint: true },
    },
    ({ test_case_id }) => run(() => data.deleteTestCase(test_case_id)),
  );

  server.registerTool(
    "list_test_categories",
    {
      description: "List a project's test categories.",
      inputSchema: { project_id: pid },
      annotations: { readOnlyHint: true },
    },
    ({ project_id }) => run(() => data.listTestCategories(project_id)),
  );

  server.registerTool(
    "create_test_category",
    {
      description: "Create a test category in a project (returns the existing one if the name is taken).",
      inputSchema: { project_id: pid, name: z.string() },
    },
    ({ project_id, name }) => run(() => data.createTestCategory(project_id, name)),
  );

  server.registerTool(
    "rename_test_category",
    {
      description: "Rename a test category.",
      inputSchema: { category_id: z.string().describe("Category id (uuid)"), name: z.string() },
    },
    ({ category_id, name }) => run(() => data.renameTestCategory(category_id, name)),
  );

  server.registerTool(
    "delete_test_category",
    {
      description: "Delete a test category. Its test cases are kept and become Uncategorized.",
      inputSchema: { category_id: z.string().describe("Category id (uuid)") },
      annotations: { destructiveHint: true },
    },
    ({ category_id }) => run(() => data.deleteTestCategory(category_id)),
  );

  return server;
}
