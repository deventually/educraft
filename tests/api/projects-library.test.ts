import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { signInAs, signedRequest } from "../helpers/session";

// "Mijn werk" (new design, piece 2): the loader gives each piece of work its kind and its
// day in the institution's time zone, and today's date, so the page can group and filter.

process.env.DATABASE_URL = "file::memory:";

let generations: typeof import("~/server/repositories/generations.server");
let projects: typeof import("~/routes/projects._index");

beforeAll(async () => {
  generations = await import("~/server/repositories/generations.server");
  projects = await import("~/routes/projects._index");
});

beforeEach(() => signInAs({ id: "lib-a", name: "A" }));

type Data = {
  today: string;
  timeZone: string;
  generations: { toolSlug: string; kind: string | null; day: string; resumable: boolean }[];
};

describe("/projects loader — Mijn werk", () => {
  it("gives each piece of work its kind and day, and today's date in the institution's zone", async () => {
    for (const toolSlug of ["test-items", "difficult-conversation", "gone-tool"])
      await generations.saveGeneration({
        userId: "lib-a",
        toolSlug,
        input: {},
        outputMarkdown: "# Werk",
        model: "test",
        outputLanguage: "nl",
      } as never);

    const data = (await projects.loader({
      request: signedRequest("http://localhost/projects"),
    } as never)) as Data;

    expect(data.timeZone).toBe("Europe/Amsterdam");
    expect(data.today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const kinds = Object.fromEntries(data.generations.map((g) => [g.toolSlug, g.kind]));
    expect(kinds).toEqual({
      "test-items": "tests",
      "difficult-conversation": "chats",
      "gone-tool": null,
    });
    for (const g of data.generations) expect(g.day).toBe(data.today);
    // Going on in the tool: only where the tool still exists for this teacher.
    const resumable = Object.fromEntries(data.generations.map((g) => [g.toolSlug, g.resumable]));
    expect(resumable).toEqual({
      "test-items": true,
      "difficult-conversation": true,
      "gone-tool": false,
    });
  });
});

describe("/projects — versions of one piece of work", () => {
  const save = (continues?: string) =>
    generations.saveGeneration({
      userId: "ver-a",
      toolSlug: "lesson-plan",
      input: {},
      outputMarkdown: "# Les",
      model: "test",
      outputLanguage: "nl",
      continues,
    });
  const loaded = async () =>
    (await projects.loader({ request: signedRequest("http://localhost/projects") } as never)) as {
      generations: { id: string; entryId: string; earlier: { id: string }[] }[];
    };

  it("shows a piece of work once, with its earlier versions, and deletes it with all of them", async () => {
    await signInAs({ id: "ver-a", name: "A" });
    const first = await save();
    const second = await save(first.id);
    const titles = await import("~/server/repositories/workTitles.server");
    await titles.setWorkTitle("ver-a", first.id, "Weg met het werk");
    const { generations: work } = await loaded();
    expect(work.map((w) => [w.id, w.entryId, w.earlier.map((v) => v.id)])).toEqual([
      [second.id, first.id, [first.id]],
    ]);

    const request = signedRequest("http://localhost/projects", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: "lang=nl" },
      body: new URLSearchParams({ intent: "deleteEntry", id: first.id }).toString(),
    });
    expect(await projects.action({ request } as never)).toMatchObject({ ok: true });
    expect((await loaded()).generations).toEqual([]);
    expect(await titles.listWorkTitles("ver-a")).toEqual({});
  });

  it("shows the title the teacher gave the work, for all its versions", async () => {
    await signInAs({ id: "ver-a", name: "A" });
    const first = await save();
    await save(first.id);
    const post = (fields: Record<string, string>) =>
      projects.action({
        request: signedRequest("http://localhost/projects", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: "lang=nl" },
          body: new URLSearchParams(fields).toString(),
        }),
      } as never);
    expect(await post({ intent: "rename", id: first.id, title: "SQL-joins, klas 2B" })).toEqual({
      ok: true,
      intent: "rename",
    });
    const [work] = (await loaded()).generations as unknown as { label: string }[];
    expect(work?.label).toBe("SQL-joins, klas 2B");
    // Not on someone else's work.
    expect(await post({ intent: "rename", id: "nope", title: "x" })).toMatchObject({ ok: false });
  });
});
