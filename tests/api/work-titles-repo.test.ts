import { beforeAll, describe, expect, it } from "vitest";

// A title the teacher gives a piece of work in "Mijn werk" (for every version of it). Only on
// the teacher's own work; empty goes back to the title LimeOnIt chooses; gone with the account.

process.env.DATABASE_URL = "file::memory:";

let titles: typeof import("~/server/repositories/workTitles.server");
let generations: typeof import("~/server/repositories/generations.server");
let users: typeof import("~/server/repositories/users.server");

beforeAll(async () => {
  titles = await import("~/server/repositories/workTitles.server");
  generations = await import("~/server/repositories/generations.server");
  users = await import("~/server/repositories/users.server");
});

const save = (userId: string, continues?: string) =>
  generations.saveGeneration({
    userId,
    toolSlug: "lesson-plan",
    input: {},
    outputMarkdown: "# Les",
    model: "test",
    outputLanguage: "nl",
    continues,
  });

describe("work titles", () => {
  it("names a piece of work, for all its versions, and only the owner's", async () => {
    const first = await save("wt-a");
    await save("wt-a", first.id);
    expect(await titles.setWorkTitle("wt-a", first.id, "  SQL-joins, klas 2B  ")).toBe(true);
    expect(await titles.listWorkTitles("wt-a")).toEqual({ [first.id]: "SQL-joins, klas 2B" });
    expect(await titles.setWorkTitle("wt-b", first.id, "Van mij")).toBe(false);
    expect(await titles.listWorkTitles("wt-b")).toEqual({});
    expect(await titles.setWorkTitle("wt-a", "nope", "Niets")).toBe(false);
  });

  it("goes back to the chosen title when emptied", async () => {
    const g = await save("wt-c");
    await titles.setWorkTitle("wt-c", g.id, "Eigen titel");
    await titles.setWorkTitle("wt-c", g.id, "   ");
    expect(await titles.listWorkTitles("wt-c")).toEqual({});
  });

  it("goes with the account", async () => {
    const g = await save("wt-d");
    await titles.setWorkTitle("wt-d", g.id, "Weg");
    await users.deleteUserCascade("wt-d");
    expect(await titles.listWorkTitles("wt-d")).toEqual({});
  });
});
