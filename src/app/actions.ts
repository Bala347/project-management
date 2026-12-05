"use server";

import { revalidatePath } from "next/cache";
import * as data from "@/lib/data";
import type { ProjectInput, ProjectUpdate, TaskInput, TaskUpdate, TestCaseInput, TestCaseUpdate } from "@/lib/validation";

function refresh() {
  revalidatePath("/", "layout");
}

export async function createProjectAction(input: ProjectInput) {
  const p = await data.createProject(input);
  refresh();
  return p;
}

export async function updateProjectAction(id: string, input: ProjectUpdate) {
  const p = await data.updateProject(id, input);
  refresh();
  return p;
}

export async function deleteProjectAction(id: string) {
  await data.deleteProject(id);
  refresh();
}

export async function createTaskAction(input: TaskInput) {
  const t = await data.createTask(input);
  refresh();
  return t;
}

export async function updateTaskAction(id: string, input: TaskUpdate) {
  const t = await data.updateTask(id, input);
  refresh();
  return t;
}

export async function deleteTaskAction(id: string) {
  await data.deleteTask(id);
  refresh();
}

export async function listCommentsAction(taskId: string) {
  return data.listComments(taskId);
}

export async function addCommentAction(taskId: string, body: string) {
  const c = await data.addComment(taskId, body);
  refresh();
  return c;
}

export async function updateCommentAction(id: string, body: string) {
  const c = await data.updateComment(id, body);
  refresh();
  return c;
}

export async function deleteCommentAction(id: string) {
  await data.deleteComment(id);
  refresh();
}

// ---------- Test cases ----------

export async function createTestCaseAction(input: TestCaseInput) {
  const t = await data.createTestCase(input);
  refresh();
  return t;
}

export async function updateTestCaseAction(id: string, input: TestCaseUpdate) {
  const t = await data.updateTestCase(id, input);
  refresh();
  return t;
}

export async function deleteTestCaseAction(id: string) {
  await data.deleteTestCase(id);
  refresh();
}

export async function renameTestCategoryAction(id: string, name: string) {
  const c = await data.renameTestCategory(id, name);
  refresh();
  return c;
}

export async function deleteTestCategoryAction(id: string) {
  await data.deleteTestCategory(id);
  refresh();
}
