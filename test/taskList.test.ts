import { describe, expect, it } from "vitest";
import type { Task } from "../src/db/schema";
import { buildTaskList } from "../src/lib/taskList";

let clock = 0;
function task(title: string, fields: Partial<Task> = {}): Task {
  clock += 1;
  return {
    id: title,
    projectId: "home",
    parentTaskId: null,
    title,
    description: "",
    status: "todo",
    tags: [],
    createdAt: new Date(2026, 0, 1, 0, 0, clock),
    updatedAt: new Date(2026, 0, 1, 0, 0, clock),
    ...fields,
  };
}
const noFilter = { tag: null, search: "" };
const titles = (ts: Task[]) => ts.map((t) => t.title);

describe("buildTaskList", () => {
  it("B1: with no filter, only top-level tasks are listed, each in its own status group", () => {
    const tasks = [
      task("Paint the house", { status: "in_progress" }),
      task("Buy paint", { parentTaskId: "Paint the house" }),
      task("Mow the lawn"),
      task("Fix the gate", { status: "completed" }),
    ];

    const list = buildTaskList(tasks, noFilter);

    expect(list.todo.map((r) => r.task.title)).toEqual(["Mow the lawn"]);
    expect(list.in_progress.map((r) => r.task.title)).toEqual(["Paint the house"]);
    expect(list.completed.map((r) => r.task.title)).toEqual(["Fix the gate"]);
  });

  it("B2: a parent's row carries its Subtasks, oldest first", () => {
    const parent = task("Paint the house");
    const brushes = task("Buy brushes", { parentTaskId: parent.id });
    const paint = task("Buy paint", { parentTaskId: parent.id });

    // Out of order on purpose: e.g. an optimistic add appended before a refresh.
    const list = buildTaskList([paint, parent, brushes], noFilter);

    expect(titles(list.todo[0].subtasks)).toEqual(["Buy brushes", "Buy paint"]);
  });

  it("B3: a Completed Subtask stays under its In Progress parent, not in the Completed group", () => {
    const parent = task("Paint the house", { status: "in_progress" });
    const done = task("Buy paint", { parentTaskId: parent.id, status: "completed" });

    const list = buildTaskList([parent, done], noFilter);

    expect(titles(list.in_progress[0].subtasks)).toEqual(["Buy paint"]);
    expect(list.completed).toEqual([]);
  });

  it("B4: a parent with 2 of 5 Subtasks Completed shows Progress 2/5", () => {
    const parent = task("Paint the house");
    const subs = ["completed", "todo", "completed", "in_progress", "todo"].map((status, i) =>
      task(`Step ${i}`, { parentTaskId: parent.id, status: status as Task["status"] }),
    );

    const list = buildTaskList([parent, ...subs], noFilter);

    expect(list.todo[0].progress).toEqual({ completed: 2, total: 5 });
  });

  it("B5: a task with no Subtasks has no Progress and cannot be expanded", () => {
    const list = buildTaskList([task("Mow the lawn")], noFilter);

    expect(list.todo[0]).toMatchObject({ progress: null, expandable: false });
  });

  it("B6: when a tag filter matches only a Subtask, its parent is shown expanded with just that Subtask", () => {
    const parent = task("Paint the house");
    const bug = task("Fix the ladder", { parentTaskId: parent.id, tags: ["bug"] });
    const other = task("Buy paint", { parentTaskId: parent.id });
    const unrelated = task("Mow the lawn");

    const list = buildTaskList([parent, bug, other, unrelated], { tag: "bug", search: "" });

    expect(list.todo).toHaveLength(1);
    expect(list.todo[0]).toMatchObject({ task: parent, autoExpanded: true });
    expect(titles(list.todo[0].subtasks)).toEqual(["Fix the ladder"]);
    expect(list.todo[0].progress).toEqual({ completed: 0, total: 2 });
  });

  it("B7: when a search matches the parent and one Subtask, the parent is shown and that Subtask is visible", () => {
    const parent = task("Paint the house");
    const match = task("Paint the fence", { parentTaskId: parent.id });
    const other = task("Buy brushes", { parentTaskId: parent.id });

    const [row] = buildTaskList([parent, match, other], { tag: null, search: "paint" }).todo;

    expect(row.task).toBe(parent);
    expect(row.autoExpanded).toBe(true);
    expect(titles(row.subtasks)).toContain("Paint the fence");
  });

  it("B8: when a filter matches only the parent, it is shown collapsed with all its Subtasks available", () => {
    const parent = task("Paint the house", { tags: ["diy"] });
    const a = task("Buy paint", { parentTaskId: parent.id });
    const b = task("Buy brushes", { parentTaskId: parent.id });

    const [row] = buildTaskList([parent, a, b], { tag: "diy", search: "" }).todo;

    expect(row).toMatchObject({ task: parent, autoExpanded: false, expandable: true });
    expect(titles(row.subtasks)).toEqual(["Buy paint", "Buy brushes"]);
  });

  it("B9: when a filter matches nothing in a family, the parent and its Subtasks are hidden", () => {
    const parent = task("Paint the house");
    const sub = task("Buy paint", { parentTaskId: parent.id });
    const other = task("Fix the gate", { tags: ["bug"] });

    const list = buildTaskList([parent, sub, other], { tag: "bug", search: "" });

    expect(list.todo.map((r) => r.task.title)).toEqual(["Fix the gate"]);
  });
});
