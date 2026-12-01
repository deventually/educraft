import { describe, expect, it } from "vitest";
import { getToolBySlug } from "~/lib/registry";
import { filterWork, groupByPeriod, groupVersions, periodOf, workKindOf } from "~/lib/work/library";

// "Mijn werk" (new design, piece 2): search, a filter per kind of work, and groups per period.
// Pure: the loader passes the day of each piece of work in the institution's time zone.

const tool = (slug: string) => getToolBySlug(slug);

describe("workKindOf", () => {
  it("files lesson and design work under lessons and assignments", () => {
    expect(workKindOf(tool("lesson-plan"))).toBe("lessons");
    expect(workKindOf(tool("clear-assignment"))).toBe("lessons");
    expect(workKindOf(tool("contextualization"))).toBe("lessons");
  });

  it("files tests and rubrics, and marking, each under their own kind", () => {
    expect(workKindOf(tool("test-items"))).toBe("tests");
    expect(workKindOf(tool("rubric-builder"))).toBe("tests");
    expect(workKindOf(tool("stage-assessment"))).toBe("reviews");
  });

  it("files every conversation, and preparing one, under conversations", () => {
    expect(workKindOf(tool("difficult-conversation"))).toBe("chats");
    expect(workKindOf(tool("bloom-by-design"))).toBe("chats");
    expect(workKindOf(tool("socratic-partner"))).toBe("chats");
    expect(workKindOf(tool("conversation-prep"))).toBe("chats");
  });

  it("leaves a tool it does not know out of every filter but 'all'", () => {
    expect(workKindOf(undefined)).toBeNull();
  });
});

describe("periodOf", () => {
  const today = "2026-12-01"; // a Tuesday

  it("says today, this week, last week or earlier, with weeks from Monday", () => {
    expect(periodOf("2026-12-01", today)).toBe("today");
    expect(periodOf("2026-11-30", today)).toBe("thisWeek");
    expect(periodOf("2026-11-29", today)).toBe("lastWeek");
    expect(periodOf("2026-11-23", today)).toBe("lastWeek");
    expect(periodOf("2026-11-22", today)).toBe("earlier");
  });
});

type Item = {
  id: string;
  day: string;
  title: string;
  tool: string;
  courses: string[];
  kind: string | null;
};
const item = (id: string, day: string, over: Partial<Item> = {}): Item => ({
  id,
  day,
  title: `Titel ${id}`,
  tool: "Les voorbereiden",
  courses: [],
  kind: "lessons",
  ...over,
});

describe("filterWork", () => {
  const items = [
    item("a", "2026-12-01", { title: "Lesplan SQL-joins", courses: ["Databases 1"] }),
    item("b", "2026-11-30", { tool: "Toetsvragen maken", kind: "tests" }),
    item("c", "2026-11-02", { kind: null }),
  ];

  it("shows everything for 'all' and an empty search", () => {
    expect(filterWork(items, { query: "  ", kind: "all" }).map((i) => i.id)).toEqual([
      "a",
      "b",
      "c",
    ]);
  });

  it("searches title, tool and course, ignoring case", () => {
    expect(filterWork(items, { query: "sql", kind: "all" }).map((i) => i.id)).toEqual(["a"]);
    expect(filterWork(items, { query: "TOETSVRAGEN", kind: "all" }).map((i) => i.id)).toEqual([
      "b",
    ]);
    expect(filterWork(items, { query: "databases", kind: "all" }).map((i) => i.id)).toEqual(["a"]);
  });

  it("keeps only the chosen kind, together with the search", () => {
    expect(filterWork(items, { query: "", kind: "tests" }).map((i) => i.id)).toEqual(["b"]);
    expect(filterWork(items, { query: "sql", kind: "tests" })).toEqual([]);
  });
});

describe("groupByPeriod", () => {
  it("groups in the order of the list and leaves empty periods out", () => {
    const groups = groupByPeriod(
      [item("a", "2026-12-01"), item("b", "2026-12-01"), item("c", "2026-11-02")],
      "2026-12-01",
    );
    expect(groups.map((g) => [g.period, g.items.map((i) => i.id)])).toEqual([
      ["today", ["a", "b"]],
      ["earlier", ["c"]],
    ]);
  });
});

describe("groupVersions", () => {
  const row = (id: string, entryId: string | null = null) => ({ id, entryId });

  it("keeps each piece of work once, newest version first, with its earlier versions", () => {
    // Newest first, as the list comes from the database.
    const entries = groupVersions([row("c", "a"), row("x"), row("b", "a"), row("a")]);
    expect(entries.map((e) => [e.latest.id, e.entryId, e.earlier.map((v) => v.id)])).toEqual([
      ["c", "a", ["b", "a"]],
      ["x", "x", []],
    ]);
  });

  it("still groups the versions when the first one is gone", () => {
    const entries = groupVersions([row("c", "a"), row("b", "a")]);
    expect(entries.map((e) => [e.latest.id, e.entryId, e.earlier.map((v) => v.id)])).toEqual([
      ["c", "a", ["b"]],
    ]);
  });
});
