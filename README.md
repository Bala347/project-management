# Project Management (personal)

A local-only tool for organizing work into **projects** and **tasks**. Tasks have a title, a description, tags and a status (To Do / In Progress / Completed). A task can have **Subtasks** (one level only) and **comments**. The same data is exposed to AI clients through an **MCP server**. Domain terms are defined in [GLOSSARY.md](GLOSSARY.md).

Built with Next.js 15, Tailwind, Drizzle ORM and Neon Postgres.

## Setup

```powershell
npm install
copy .env.example .env      # then paste your Neon connection string into DATABASE_URL
npm run db:push             # creates the tables in Neon
npm run dev                 # http://localhost:3000
npm test                    # runs the tests against an in-memory Postgres (no Neon needed)
```

After pulling schema changes, run `npm run db:push` again.

## Screens

- **Projects** (`/projects`): search, create, rename/recolor, and delete projects (use the ⋯ menu on a row).
- **Project** (`/projects/<id>`): tasks grouped by status.
  - Click the circle to complete a task.
  - Use "Add task" to create one inline.
  - Filter by tag, or search.
  - Click a task to open the detail panel, where you can edit the title, status, project (to move it), parent, tags and description, manage its Subtasks, and add, edit or delete comments.
  - A task with Subtasks shows its progress (e.g. `2/5`) and a chevron to show them; expanded parents get an "Add subtask" row. Filters and search also look at Subtasks: a parent whose Subtask matches is shown expanded.
  - Click the project name to rename it inline.

- **Tests** (`/projects/<id>/tests`): the project's Test Cases, grouped by category, with search and a category filter. Mark each Passed / Failed / Not run by hand; those marks are saved only in this browser (localStorage), never in the database, and "Reset all to Not run" clears them. Click a row to edit its title and description or delete it.

## MCP server (AI access)

`mcp/server.ts` is a stdio MCP server. It reads `.env` from this folder and talks to Neon directly, so **the web app doesn't need to be running**.

| Tool | Arguments |
|---|---|
| `list_projects` | – |
| `create_project` | `name` |
| `edit_project` | `project_id`, `name` |
| `delete_project` | `project_id` (also deletes its tasks) |
| `list_tasks` | `project_id?`, `parent_task_id?`, `status?`, `tag?`, `search?` |
| `create_task` | `project_id` (or `parent_task_id`), `title`, `description?`, `status?`, `tags?` |
| `update_task` | `task_id`, `title?`, `description?`, `status?`, `tags?`, `project_id?`, `parent_task_id?` (null = top-level) |
| `delete_task` | `task_id` (also deletes its Subtasks and comments) |
| `list_comments` | `task_id` |
| `add_comment` | `task_id`, `body` |
| `update_comment` | `comment_id`, `body` |
| `delete_comment` | `comment_id` |

| `list_test_cases` | `project_id`, `category?`, `search?` |
| `create_test_case` | `project_id`, `title`, `description?`, `category?` (name, created if new) |
| `create_test_cases` | `project_id`, `test_cases[]` (same fields; max 100) |
| `update_test_case` | `test_case_id`, `title?`, `description?`, `category?` (null = Uncategorized) |
| `delete_test_case` | `test_case_id` |
| `list_test_categories` / `create_test_category` / `rename_test_category` / `delete_test_category` | `project_id`, `name` / `category_id`, `name` / `category_id` |

`status` is one of `todo`, `in_progress` or `completed`.

**Claude Code**

```powershell
claude mcp add project-management --scope user -- npx --prefix D:\project-management tsx D:\project-management\mcp\server.ts
```

**Claude Desktop** (`%APPDATA%\Claude\claude_desktop_config.json`)

```json
{
  "mcpServers": {
    "project-management": {
      "command": "npx",
      "args": ["--prefix", "D:\project-management", "tsx", "D:\project-management\mcp\server.ts"]
    }
  }
}
```

To try the tools interactively, use the MCP Inspector:

```powershell
npx @modelcontextprotocol/inspector npx tsx mcp/server.ts
```
