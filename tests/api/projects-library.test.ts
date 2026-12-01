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
  const save = (continues?: string, userId = "ver-a") =>
    generations.saveGeneration({
      userId,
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

  const post = (fields: Record<string, string>) =>
    projects.action({
      request: signedRequest("http://localhost/projects", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: "lang=nl" },
        body: new URLSearchParams(fields).toString(),
      }),
    } as never);

  it("hands each earlier version over whole, to show it in the preview", async () => {
    await signInAs({ id: "ver-b", name: "B" });
    const first = await generations.saveGeneration({
      userId: "ver-b",
      toolSlug: "lesson-plan",
      input: {},
      outputMarkdown: "# Eerste",
      model: "test",
      outputLanguage: "nl",
    });
    await generations.saveGeneration({
      userId: "ver-b",
      toolSlug: "lesson-plan",
      input: {},
      outputMarkdown: "# Tweede",
      model: "test",
      outputLanguage: "nl",
      continues: first.id,
    });
    const [work] = (await loaded()).generations as unknown as {
      earlier: { id: string; outputMarkdown: string; courseLinks: unknown[] }[];
    }[];
    expect(work?.earlier).toEqual([
      expect.objectContaining({ id: first.id, outputMarkdown: "# Eerste", courseLinks: [] }),
    ]);
  });

  it("puts the work last gone on with at the top", async () => {
    await signInAs({ id: "ver-c", name: "C" });
    const older = await save(undefined, "ver-c");
    const newer = await save(undefined, "ver-c");
    const again = await save(older.id, "ver-c");
    expect((await loaded()).generations.map((w) => w.id)).toEqual([again.id, newer.id]);
  });

  it("deletes the newest version and keeps the older ones, with the title", async () => {
    await signInAs({ id: "ver-d", name: "D" });
    const first = await save(undefined, "ver-d");
    const second = await save(first.id, "ver-d");
    const titles = await import("~/server/repositories/workTitles.server");
    await titles.setWorkTitle("ver-d", first.id, "Blijft");
    expect(await post({ intent: "delete", id: second.id, entry: first.id })).toMatchObject({
      ok: true,
    });
    expect((await loaded()).generations.map((w) => [w.id, w.earlier.length])).toEqual([
      [first.id, 0],
    ]);
    expect(await titles.listWorkTitles("ver-d")).toEqual({ [first.id]: "Blijft" });
    // The last version goes: so does its title.
    await post({ intent: "delete", id: first.id, entry: first.id });
    expect(await titles.listWorkTitles("ver-d")).toEqual({});
  });

  it("forgets the kept student work once the last version of the work goes", async () => {
    await signInAs({ id: "ver-e", name: "E" });
    const docs = await import("~/server/repositories/workDocuments.server");
    const work = await generations.saveGeneration({
      userId: "ver-e",
      toolSlug: "stage-assessment",
      input: {},
      outputMarkdown: "# Beoordeling",
      model: "test",
      outputLanguage: "nl",
    });
    const next = await generations.saveGeneration({
      userId: "ver-e",
      toolSlug: "stage-assessment",
      input: {},
      outputMarkdown: "# Beoordeling 2",
      model: "test",
      outputLanguage: "nl",
      continues: work.id,
    });
    await docs.keepWorkDocuments("ver-e", work.id, { codes: { "STUDENT-1": "Jan" } });
    await post({ intent: "delete", id: work.id });
    expect((await docs.workDocumentsFor("ver-e", next.id))?.codes).toEqual({ "STUDENT-1": "Jan" });
    // The last version goes without the form naming its entry: the kept work still goes.
    await post({ intent: "delete", id: next.id });
    expect(
      (await import("~/server/db.server"))
        .getDb()
        .select()
        .from((await import("~/server/schema.server")).workDocuments)
        .all()
        .filter((r) => r.userId === "ver-e"),
    ).toEqual([]);
  });

  it("forgets the kept student work with the whole piece of work", async () => {
    await signInAs({ id: "ver-f", name: "F" });
    const docs = await import("~/server/repositories/workDocuments.server");
    const work = await save(undefined, "ver-f");
    await generations.saveGeneration({
      userId: "ver-f",
      toolSlug: "lesson-plan",
      input: {},
      outputMarkdown: "# Les 2",
      model: "test",
      outputLanguage: "nl",
      continues: work.id,
    });
    await docs.keepWorkDocuments("ver-f", work.id, { codes: { "STUDENT-1": "Jan" } });
    await post({ intent: "deleteEntry", id: work.id });
    const db = await import("~/server/db.server");
    const schema = await import("~/server/schema.server");
    expect(
      db
        .getDb()
        .select()
        .from(schema.workDocuments)
        .all()
        .filter((r) => r.userId === "ver-f"),
    ).toEqual([]);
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
