import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createServer } from "../mcp/tools";
import { useTestDb } from "./db";

let testDb: Awaited<ReturnType<typeof useTestDb>>;
let client: Client;

beforeEach(async () => {
  testDb = await useTestDb();
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await createServer().connect(serverSide);
  client = new Client({ name: "test", version: "0.0.0" });
  await client.connect(clientSide);
});
afterEach(async () => {
  await client.close();
  await testDb.close();
});

type ToolResult = { content: { type: string; text: string }[]; isError?: boolean };

async function call(name: string, args: Record<string, unknown> = {}) {
  const result = (await client.callTool({ name, arguments: args })) as ToolResult;
  const text = result.content[0].text;
  if (result.isError) return { error: text };
  return JSON.parse(text);
}

describe("MCP tools", () => {
  it("C1: create_task with parent_task_id creates a Subtask", async () => {
    const project = await call("create_project", { name: "Home" });
    const parent = await call("create_task", { project_id: project.id, title: "Paint the house" });

    const sub = await call("create_task", { parent_task_id: parent.id, title: "Buy paint" });

    expect(sub).toMatchObject({ parentTaskId: parent.id, projectId: project.id });
  });

  it("C2: create_task under a Subtask returns a tool error and the server keeps working", async () => {
    const project = await call("create_project", { name: "Home" });
    const parent = await call("create_task", { project_id: project.id, title: "Paint the house" });
    const sub = await call("create_task", { parent_task_id: parent.id, title: "Buy paint" });

    const result = await call("create_task", { parent_task_id: sub.id, title: "Pick a colour" });

    expect(result.error).toMatch(/one level/i);
    expect(await call("list_projects")).toHaveLength(1);
  });

  it("C3: add_comment, update_comment, list_comments and delete_comment work end to end", async () => {
    const project = await call("create_project", { name: "Home" });
    const task = await call("create_task", { project_id: project.id, title: "Paint the house" });

    const comment = await call("add_comment", { task_id: task.id, body: "Went with the blue." });
    await call("update_comment", { comment_id: comment.id, body: "Went with the green." });
    const listed = await call("list_comments", { task_id: task.id });
    expect(listed).toEqual([expect.objectContaining({ body: "Went with the green.", editedAt: expect.any(String) })]);

    await call("delete_comment", { comment_id: comment.id });
    expect(await call("list_comments", { task_id: task.id })).toEqual([]);
  });

  it("C4: test case tools create in bulk, list, update and delete", async () => {
    const project = await call("create_project", { name: "Shop" });
    const made = await call("create_test_cases", {
      project_id: project.id,
      test_cases: [{ title: "Sign in", category: "Login" }, { title: "Pay by card" }],
    });
    expect(made.map((m: { code: string }) => m.code)).toEqual(["TC-1", "TC-2"]);

    await call("update_test_case", { test_case_id: made[1].id, category: "Checkout", description: "Use a saved card" });
    const listed = await call("list_test_cases", { project_id: project.id, category: "Checkout" });
    expect(listed).toEqual([expect.objectContaining({ title: "Pay by card", description: "Use a saved card" })]);

    await call("delete_test_case", { test_case_id: made[0].id });
    expect(await call("list_test_cases", { project_id: project.id })).toHaveLength(1);
    expect(await call("list_test_categories", { project_id: project.id })).toHaveLength(2);
  });
});
