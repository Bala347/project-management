import { afterEach, beforeEach, describe, expect, it } from "vitest";
import * as data from "../src/lib/data";
import { useTestDb } from "./db";

let testDb: Awaited<ReturnType<typeof useTestDb>>;
beforeEach(async () => {
  testDb = await useTestDb();
});
afterEach(() => testDb.close());

describe("test cases", () => {
  it("numbers cases per project and never reuses a number", async () => {
    const a = await data.createProject({ name: "A" });
    const b = await data.createProject({ name: "B" });
    const a1 = await data.createTestCase({ projectId: a.id, title: "one" });
    const a2 = await data.createTestCase({ projectId: a.id, title: "two" });
    const b1 = await data.createTestCase({ projectId: b.id, title: "other" });
    expect([a1.code, a2.code, b1.code]).toEqual(["TC-1", "TC-2", "TC-1"]);

    await data.deleteTestCase(a2.id);
    expect((await data.createTestCase({ projectId: a.id, title: "three" })).code).toBe("TC-2");
  });

  it("creates a category from a name once, case-insensitively, and groups cases", async () => {
    const p = await data.createProject({ name: "A" });
    await data.createTestCase({ projectId: p.id, title: "x", category: "Login" });
    await data.createTestCase({ projectId: p.id, title: "y", category: "login" });
    expect(await data.listTestCategories(p.id)).toHaveLength(1);
    expect((await data.listTestCases({ projectId: p.id, category: "LOGIN" })).map((c) => c.title)).toEqual(["x", "y"]);
  });

  it("deleting a category leaves its cases Uncategorized", async () => {
    const p = await data.createProject({ name: "A" });
    const tc = await data.createTestCase({ projectId: p.id, title: "x", category: "Login" });
    const [cat] = await data.listTestCategories(p.id);
    await data.deleteTestCategory(cat.id);
    expect(await data.listTestCases({ projectId: p.id, category: "" })).toEqual([expect.objectContaining({ id: tc.id, category: null })]);
  });

  it("update changes only provided fields; category null clears it", async () => {
    const p = await data.createProject({ name: "A" });
    const tc = await data.createTestCase({ projectId: p.id, title: "x", description: "d", category: "Login" });
    const u = await data.updateTestCase(tc.id, { title: "y" });
    expect(u).toMatchObject({ title: "y", description: "d", category: "Login" });
    expect((await data.updateTestCase(tc.id, { category: null })).category).toBeNull();
  });

  it("bulk create keeps order and adds nothing if one item is invalid", async () => {
    const p = await data.createProject({ name: "A" });
    await expect(data.createTestCases(p.id, [{ title: "ok" }, { title: "  " }])).rejects.toThrow();
    expect(await data.listTestCases({ projectId: p.id })).toHaveLength(0);
    const made = await data.createTestCases(p.id, [{ title: "a" }, { title: "b", category: "C" }]);
    expect(made.map((c) => c.code)).toEqual(["TC-1", "TC-2"]);
  });

  it("deleting a project deletes its test cases and categories", async () => {
    const p = await data.createProject({ name: "A" });
    await data.createTestCase({ projectId: p.id, title: "x", category: "Login" });
    await data.deleteProject(p.id);
    expect(await data.listTestCases({ projectId: p.id })).toEqual([]);
    expect(await data.listTestCategories(p.id)).toEqual([]);
  });
});
