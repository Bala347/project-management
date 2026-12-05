import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createProject, createTask, deleteTask, getTask, listTasks, updateTask } from "../src/lib/data";
import { useTestDb } from "./db";

let testDb: Awaited<ReturnType<typeof useTestDb>>;
beforeEach(async () => {
  testDb = await useTestDb();
});
afterEach(async () => {
  await testDb.close();
});

describe("Subtasks", () => {
  it("A1: creating a task with a parent makes it a Subtask of that parent", async () => {
    const project = await createProject({ name: "Home" });
    const parent = await createTask({ projectId: project.id, title: "Paint the house" });

    const sub = await createTask({ projectId: project.id, parentTaskId: parent.id, title: "Buy paint" });

    expect(sub.parentTaskId).toBe(parent.id);
  });

  it("A2: a Subtask created without a project gets its parent's project", async () => {
    const project = await createProject({ name: "Home" });
    const parent = await createTask({ projectId: project.id, title: "Paint the house" });

    const sub = await createTask({ parentTaskId: parent.id, title: "Buy paint" });

    expect(sub.projectId).toBe(project.id);
  });

  it("A3: a Subtask with a project different from its parent's is rejected", async () => {
    const home = await createProject({ name: "Home" });
    const work = await createProject({ name: "Work" });
    const parent = await createTask({ projectId: home.id, title: "Paint the house" });

    await expect(createTask({ projectId: work.id, parentTaskId: parent.id, title: "Buy paint" })).rejects.toThrow(
      /same project/i,
    );
  });

  it("A4: a Subtask cannot be created under a Subtask", async () => {
    const project = await createProject({ name: "Home" });
    const parent = await createTask({ projectId: project.id, title: "Paint the house" });
    const sub = await createTask({ parentTaskId: parent.id, title: "Buy paint" });

    await expect(createTask({ parentTaskId: sub.id, title: "Pick a colour" })).rejects.toThrow(/one level/i);
  });

  it("A5: a Subtask under a parent that doesn't exist is rejected", async () => {
    const missing = "00000000-0000-4000-8000-000000000000";

    await expect(createTask({ parentTaskId: missing, title: "Buy paint" })).rejects.toThrow(
      `Parent task ${missing} not found`,
    );
  });

  it("A6: a top-level task can be made a Subtask of another top-level task in the same project", async () => {
    const project = await createProject({ name: "Home" });
    const parent = await createTask({ projectId: project.id, title: "Paint the house" });
    const task = await createTask({ projectId: project.id, title: "Buy paint" });

    const moved = await updateTask(task.id, { parentTaskId: parent.id });

    expect(moved.parentTaskId).toBe(parent.id);
  });

  it("A7: a task cannot be made a Subtask of a task in another project", async () => {
    const home = await createProject({ name: "Home" });
    const work = await createProject({ name: "Work" });
    const parent = await createTask({ projectId: work.id, title: "Quarterly report" });
    const task = await createTask({ projectId: home.id, title: "Buy paint" });

    await expect(updateTask(task.id, { parentTaskId: parent.id })).rejects.toThrow(/same project/i);
  });

  it("A8: a task that has Subtasks cannot be made a Subtask", async () => {
    const project = await createProject({ name: "Home" });
    const house = await createTask({ projectId: project.id, title: "Renovate" });
    const paint = await createTask({ projectId: project.id, title: "Paint the house" });
    await createTask({ parentTaskId: paint.id, title: "Buy paint" });

    await expect(updateTask(paint.id, { parentTaskId: house.id })).rejects.toThrow(/has Subtasks/i);
  });

  it("A9: a task cannot be its own parent", async () => {
    const project = await createProject({ name: "Home" });
    const task = await createTask({ projectId: project.id, title: "Paint the house" });

    await expect(updateTask(task.id, { parentTaskId: task.id })).rejects.toThrow(/own parent/i);
  });

  it("A10: setting a Subtask's parent to none makes it a top-level task in the same project", async () => {
    const project = await createProject({ name: "Home" });
    const parent = await createTask({ projectId: project.id, title: "Paint the house" });
    const sub = await createTask({ parentTaskId: parent.id, title: "Buy paint" });

    const promoted = await updateTask(sub.id, { parentTaskId: null });

    expect(promoted.parentTaskId).toBeNull();
    expect(promoted.projectId).toBe(project.id);
  });

  it("A11: a Subtask can move to a different parent in the same project", async () => {
    const project = await createProject({ name: "Home" });
    const paint = await createTask({ projectId: project.id, title: "Paint the house" });
    const garden = await createTask({ projectId: project.id, title: "Tidy the garden" });
    const sub = await createTask({ parentTaskId: paint.id, title: "Buy gloves" });

    const moved = await updateTask(sub.id, { parentTaskId: garden.id });

    expect(moved.parentTaskId).toBe(garden.id);
  });

  it("A12: moving a parent to another project moves all its Subtasks too", async () => {
    const home = await createProject({ name: "Home" });
    const work = await createProject({ name: "Work" });
    const parent = await createTask({ projectId: home.id, title: "Office move" });
    await createTask({ parentTaskId: parent.id, title: "Pack boxes" });
    await createTask({ parentTaskId: parent.id, title: "Book a van" });

    await updateTask(parent.id, { projectId: work.id });

    const titles = (await listTasks({ projectId: work.id })).map((t) => t.title);
    expect(titles).toEqual(["Office move", "Pack boxes", "Book a van"]);
    expect(await listTasks({ projectId: home.id })).toEqual([]);
  });

  it("A13: a Subtask's project cannot be changed on its own", async () => {
    const home = await createProject({ name: "Home" });
    const work = await createProject({ name: "Work" });
    const parent = await createTask({ projectId: home.id, title: "Paint the house" });
    const sub = await createTask({ parentTaskId: parent.id, title: "Buy paint" });

    await expect(updateTask(sub.id, { projectId: work.id })).rejects.toThrow(/moves with its parent/i);
    expect((await getTask(sub.id))?.projectId).toBe(home.id);
  });

  it("A14: completing every Subtask leaves the parent's status unchanged", async () => {
    const project = await createProject({ name: "Home" });
    const parent = await createTask({ projectId: project.id, title: "Paint the house", status: "in_progress" });
    const a = await createTask({ parentTaskId: parent.id, title: "Buy paint" });
    const b = await createTask({ parentTaskId: parent.id, title: "Buy brushes" });

    await updateTask(a.id, { status: "completed" });
    await updateTask(b.id, { status: "completed" });

    expect((await getTask(parent.id))?.status).toBe("in_progress");
  });

  it("A15: completing a parent with open Subtasks is allowed and leaves the Subtasks unchanged", async () => {
    const project = await createProject({ name: "Home" });
    const parent = await createTask({ projectId: project.id, title: "Paint the house" });
    const sub = await createTask({ parentTaskId: parent.id, title: "Buy paint", status: "todo" });

    const done = await updateTask(parent.id, { status: "completed" });

    expect(done.status).toBe("completed");
    expect((await getTask(sub.id))?.status).toBe("todo");
  });

  it("A16: deleting a parent deletes its Subtasks", async () => {
    const project = await createProject({ name: "Home" });
    const parent = await createTask({ projectId: project.id, title: "Paint the house" });
    const sub = await createTask({ parentTaskId: parent.id, title: "Buy paint" });

    await deleteTask(parent.id);

    expect(await getTask(sub.id)).toBeNull();
  });

  it("A17: deleting a Subtask leaves the parent and the other Subtasks", async () => {
    const project = await createProject({ name: "Home" });
    const parent = await createTask({ projectId: project.id, title: "Paint the house" });
    const a = await createTask({ parentTaskId: parent.id, title: "Buy paint" });
    await createTask({ parentTaskId: parent.id, title: "Buy brushes" });

    await deleteTask(a.id);

    const titles = (await listTasks({ projectId: project.id })).map((t) => t.title);
    expect(titles).toEqual(["Paint the house", "Buy brushes"]);
  });

  it("A18: listing a project's tasks gives each task its parent and Subtask counts", async () => {
    const project = await createProject({ name: "Home" });
    const parent = await createTask({ projectId: project.id, title: "Paint the house" });
    await createTask({ parentTaskId: parent.id, title: "Buy paint", status: "completed" });
    await createTask({ parentTaskId: parent.id, title: "Buy brushes" });

    const [p, a, b] = await listTasks({ projectId: project.id });

    expect(p).toMatchObject({ parentTaskId: null, subtaskCount: 2, completedSubtaskCount: 1 });
    expect(a).toMatchObject({ parentTaskId: parent.id, subtaskCount: 0, completedSubtaskCount: 0 });
    expect(b).toMatchObject({ parentTaskId: parent.id, subtaskCount: 0, completedSubtaskCount: 0 });
  });

  it("A19: filtering by parent lists only that parent's Subtasks, oldest first", async () => {
    const project = await createProject({ name: "Home" });
    const paint = await createTask({ projectId: project.id, title: "Paint the house" });
    const garden = await createTask({ projectId: project.id, title: "Tidy the garden" });
    await createTask({ parentTaskId: paint.id, title: "Buy paint" });
    await createTask({ parentTaskId: garden.id, title: "Buy gloves" });
    await createTask({ parentTaskId: paint.id, title: "Buy brushes" });

    const titles = (await listTasks({ parentTaskId: paint.id })).map((t) => t.title);

    expect(titles).toEqual(["Buy paint", "Buy brushes"]);
  });
});
