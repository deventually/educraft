import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { signInAs, signedRequest } from "../helpers/session";

// Going on from "Mijn werk" (`/tools/<slug>?resume=<id>`): the tool page starts with the
// caller's own saved work of that tool. Someone else's work, or work of another tool, is
// simply not taken up; the page opens empty, as without `resume`.

process.env.DATABASE_URL = "file::memory:";

let toolRoute: typeof import("~/routes/tool");
let generations: typeof import("~/server/repositories/generations.server");

beforeAll(async () => {
  toolRoute = await import("~/routes/tool");
  generations = await import("~/server/repositories/generations.server");
});

beforeEach(() => signInAs({ id: "res-a" }));

type Loaded = {
  resume: {
    memory: { sandbox: { values: Record<string, unknown> }; output: string };
    entryId: string;
  } | null;
};
const load = (slug: string, query: string) =>
  toolRoute.loader({
    request: signedRequest(`http://localhost/tools/${slug}${query}`),
    params: { slug },
    context: {},
  } as never) as Promise<Loaded>;

const save = (userId: string, toolSlug = "lesson-plan") =>
  generations.saveGeneration({
    userId,
    toolSlug,
    input: { learningGoal: "SQL-joins" },
    outputMarkdown: "# Lesplan",
    model: "test",
    outputLanguage: "nl",
  } as never);

describe("/tools/:slug?resume=", () => {
  it("starts the tool with the caller's own saved work", async () => {
    const g = await save("res-a");
    const { resume } = await load("lesson-plan", `?resume=${g.id}`);
    expect(resume?.memory.sandbox.values).toEqual({ learningGoal: "SQL-joins" });
    expect(resume?.memory.output).toBe("# Lesplan");
    // What the tool makes next is the next version of this piece of work.
    expect(resume?.entryId).toBe(g.id);
  });

  it("continues the entry of an earlier version", async () => {
    const first = await save("res-a");
    const second = await generations.saveGeneration({
      userId: "res-a",
      toolSlug: "lesson-plan",
      input: {},
      outputMarkdown: "# Versie 2",
      model: "test",
      outputLanguage: "nl",
      continues: first.id,
    });
    expect((await load("lesson-plan", `?resume=${second.id}`)).resume?.entryId).toBe(first.id);
  });

  it("does not take up someone else's work", async () => {
    const g = await save("res-b");
    expect((await load("lesson-plan", `?resume=${g.id}`)).resume).toBeNull();
  });

  it("does not take up work of another tool", async () => {
    const g = await save("res-a", "differentiation");
    expect((await load("lesson-plan", `?resume=${g.id}`)).resume).toBeNull();
  });

  it("brings back the kept report and the names of student work", async () => {
    const docs = await import("~/server/repositories/workDocuments.server");
    const g = await generations.saveGeneration({
      userId: "res-a",
      toolSlug: "stage-assessment",
      input: { document: "Verslag van [STUDENT-1]." },
      outputMarkdown: "# Beoordeling",
      model: "test",
      outputLanguage: "nl",
    });
    await docs.keepWorkDocuments("res-a", g.id, {
      files: [
        {
          field: "document",
          name: "verslag.pdf",
          type: "application/pdf",
          bytes: new Uint8Array([1]),
        },
      ],
      codes: { "STUDENT-1": "Jan Jansen" },
    });
    const { resume } = (await load("stage-assessment", `?resume=${g.id}`)) as unknown as {
      resume: {
        memory: { sandbox: { values: Record<string, unknown> } };
        documents: { field: string; name: string }[];
      };
    };
    expect(resume.memory.sandbox.values.document).toBe("Verslag van [STUDENT-1].");
    expect((resume.memory as unknown as { codes: unknown }).codes).toEqual({
      "STUDENT-1": "Jan Jansen",
    });
    expect(resume.documents).toEqual([
      expect.objectContaining({ field: "document", name: "verslag.pdf", type: "application/pdf" }),
    ]);
  });

  it("opens empty without resume", async () => {
    expect((await load("lesson-plan", "")).resume).toBeNull();
  });
});
