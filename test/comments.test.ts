import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  addComment,
  createProject,
  createTask,
  deleteProject,
  deleteTask,
  getTask,
  deleteComment,
  listComments,
  listTasks,
  updateComment,
} from "../src/lib/data";
import { useTestDb } from "./db";

let testDb: Awaited<ReturnType<typeof useTestDb>>;
beforeEach(async () => {
  testDb = await useTestDb();
});
afterEach(async () => {
  await testDb.close();
});

async function aTask() {
  const project = await createProject({ name: "Home" });
  return createTask({ projectId: project.id, title: "Paint the house" });
}

describe("Comments", () => {
  it("A21: a comment added to a task keeps its text and posting time, and is not edited", async () => {
    const task = await aTask();
    const before = Date.now();

    const comment = await addComment(task.id, "Went with the blue.");

    expect(comment).toMatchObject({ taskId: task.id, body: "Went with the blue.", editedAt: null });
    expect(comment.createdAt.getTime()).toBeGreaterThanOrEqual(before - 1000);
  });

  it("A22: a comment can be added to a Subtask", async () => {
    const parent = await aTask();
    const sub = await createTask({ parentTaskId: parent.id, title: "Buy paint" });

    const comment = await addComment(sub.id, "Two tins should do.");

    expect(comment.taskId).toBe(sub.id);
  });

  it("A23: an empty or whitespace-only comment is rejected", async () => {
    const task = await aTask();

    await expect(addComment(task.id, "")).rejects.toThrow(/empty/i);
    await expect(addComment(task.id, "   \n\t ")).rejects.toThrow(/empty/i);
  });

  it("A24: a comment longer than 20,000 characters is rejected", async () => {
    const task = await aTask();

    await expect(addComment(task.id, "a".repeat(20001))).rejects.toThrow(/20,000/);
    await expect(addComment(task.id, "a".repeat(20000))).resolves.toMatchObject({ taskId: task.id });
  });

  it("A25: a comment on a task that doesn't exist is rejected", async () => {
    const missing = "00000000-0000-4000-8000-000000000000";

    await expect(addComment(missing, "Hello")).rejects.toThrow(`Task ${missing} not found`);
  });

  it("A26: a task's comments are listed oldest first, with line breaks kept", async () => {
    const task = await aTask();
    await addComment(task.id, "First coat done.");
    await addComment(task.id, "Second coat:\nneeds another day\nto dry.");

    const bodies = (await listComments(task.id)).map((c) => c.body);

    expect(bodies).toEqual(["First coat done.", "Second coat:\nneeds another day\nto dry."]);
  });

  it("A27: editing a comment changes its text and marks it as edited, keeping its posting time", async () => {
    const task = await aTask();
    const original = await addComment(task.id, "Went with the blue.");

    const edited = await updateComment(original.id, "Went with the green.");

    expect(edited.body).toBe("Went with the green.");
    expect(edited.editedAt).toBeInstanceOf(Date);
    expect(edited.createdAt).toEqual(original.createdAt);
    expect((await listComments(task.id)).map((c) => c.body)).toEqual(["Went with the green."]);
  });

  it("A28: editing a comment so it's empty is rejected", async () => {
    const task = await aTask();
    const comment = await addComment(task.id, "Went with the blue.");

    await expect(updateComment(comment.id, "  ")).rejects.toThrow(/empty/i);
    expect((await listComments(task.id))[0].body).toBe("Went with the blue.");
  });

  it("A29: deleting a comment removes it and lowers the task's comment count", async () => {
    const task = await aTask();
    const first = await addComment(task.id, "First coat done.");
    await addComment(task.id, "Second coat done.");
    expect((await listTasks({ projectId: task.projectId }))[0].commentCount).toBe(2);

    await deleteComment(first.id);

    expect((await listComments(task.id)).map((c) => c.body)).toEqual(["Second coat done."]);
    expect((await listTasks({ projectId: task.projectId }))[0].commentCount).toBe(1);
  });

  it("A30: editing or deleting a comment that doesn't exist is rejected", async () => {
    const missing = "00000000-0000-4000-8000-000000000000";

    await expect(updateComment(missing, "Hello")).rejects.toThrow(`Comment ${missing} not found`);
    await expect(deleteComment(missing)).rejects.toThrow(`Comment ${missing} not found`);
  });

  it("A31: deleting a task removes its comments", async () => {
    const task = await aTask();
    await addComment(task.id, "First coat done.");

    await deleteTask(task.id);

    expect(await listComments(task.id)).toEqual([]);
  });

  it("A20: deleting a project removes its parents, Subtasks and their comments", async () => {
    const parent = await aTask();
    const sub = await createTask({ parentTaskId: parent.id, title: "Buy paint" });
    await addComment(parent.id, "On parent");
    await addComment(sub.id, "On subtask");

    await deleteProject(parent.projectId);

    expect(await getTask(parent.id)).toBeNull();
    expect(await getTask(sub.id)).toBeNull();
    expect(await listComments(parent.id)).toEqual([]);
    expect(await listComments(sub.id)).toEqual([]);
  });
});
