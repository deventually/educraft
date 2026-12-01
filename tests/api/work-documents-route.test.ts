import { beforeAll, describe, expect, it } from "vitest";
import { signInAs, signedRequest } from "../helpers/session";

// /api/work-documents: after assessing student work, the browser hands the originals and the
// names to keep with the work (BESLUIT-2026-12-01-2); going on fetches an original back.
// Only for the teacher's own work of a tool that handles student work, only PDF or Word.

process.env.DATABASE_URL = "file::memory:";

let route: typeof import("~/routes/api.work-documents");
let fileRoute: typeof import("~/routes/api.work-documents.$id");
let generations: typeof import("~/server/repositories/generations.server");
let docs: typeof import("~/server/repositories/workDocuments.server");

beforeAll(async () => {
  route = await import("~/routes/api.work-documents");
  fileRoute = await import("~/routes/api.work-documents.$id");
  generations = await import("~/server/repositories/generations.server");
  docs = await import("~/server/repositories/workDocuments.server");
});

const PDF = "application/pdf";
const save = (userId: string, toolSlug = "stage-assessment") =>
  generations.saveGeneration({
    userId,
    toolSlug,
    input: {},
    outputMarkdown: "# Beoordeling",
    model: "test",
    outputLanguage: "nl",
  });

async function post(fields: [string, string | File][]): Promise<Response> {
  const form = new FormData();
  for (const [k, v] of fields) form.append(k, v);
  const request = signedRequest("http://localhost/api/work-documents", {
    method: "POST",
    body: form,
  });
  return (await route.action({ request, params: {}, context: {} } as never)) as Response;
}

const pdf = (text = "%PDF verslag van Jan") => new File([text], "verslag.pdf", { type: PDF });

describe("/api/work-documents", () => {
  it("keeps the originals and the names with the teacher's own assessment", async () => {
    await signInAs({ id: "wd-a" });
    const work = await save("wd-a");
    const res = await post([
      ["generationId", work.id],
      ["field", "document"],
      ["file", pdf()],
      ["codes", JSON.stringify({ "[Student 1]": "Jan" })],
    ]);
    expect(res.status).toBe(200);
    const kept = await docs.workDocumentsFor("wd-a", work.id);
    expect(kept?.files.map((f) => f.name)).toEqual(["verslag.pdf"]);
    expect(kept?.codes).toEqual({ "[Student 1]": "Jan" });

    const file = (await fileRoute.loader({
      request: signedRequest(`http://localhost/api/work-documents/${kept!.files[0]!.id}`),
      params: { id: kept!.files[0]!.id },
      context: {},
    } as never)) as Response;
    expect(file.status).toBe(200);
    expect(file.headers.get("content-type")).toBe(PDF);
    expect(file.headers.get("cache-control")).toBe("no-store");
    expect(await file.text()).toBe("%PDF verslag van Jan");
  });

  it("refuses someone else's work, and gives nobody else the file", async () => {
    await signInAs({ id: "wd-b" });
    const work = await save("wd-b");
    await post([
      ["generationId", work.id],
      ["field", "document"],
      ["file", pdf()],
    ]);
    const [kept] = (await docs.workDocumentsFor("wd-b", work.id))!.files;
    await signInAs({ id: "wd-c" });
    expect(
      (
        await post([
          ["generationId", work.id],
          ["field", "document"],
          ["file", pdf()],
        ])
      ).status,
    ).toBe(404);
    const res = (await fileRoute.loader({
      request: signedRequest(`http://localhost/api/work-documents/${kept!.id}`),
      params: { id: kept!.id },
      context: {},
    } as never)) as Response;
    expect(res.status).toBe(404);
  });

  it("keeps nothing for a tool that does not handle student work, or a field it lacks", async () => {
    await signInAs({ id: "wd-d" });
    const plan = await save("wd-d", "lesson-plan");
    expect(
      (
        await post([
          ["generationId", plan.id],
          ["field", "document"],
          ["file", pdf()],
        ])
      ).status,
    ).toBe(400);
    const work = await save("wd-d");
    expect(
      (
        await post([
          ["generationId", work.id],
          ["field", "documentType"],
          ["file", pdf()],
        ])
      ).status,
    ).toBe(400);
  });

  it("takes only PDF or Word files", async () => {
    await signInAs({ id: "wd-e" });
    const work = await save("wd-e");
    const res = await post([
      ["generationId", work.id],
      ["field", "document"],
      ["file", new File(["<script>"], "x.html", { type: "text/html" })],
    ]);
    expect(res.status).toBe(400);
    expect((await docs.workDocumentsFor("wd-e", work.id))?.files).toEqual([]);
  });

  it("needs a signed-in teacher", async () => {
    const request = new Request("http://localhost/api/work-documents", {
      method: "POST",
      body: new FormData(),
    });
    await expect(
      route.action({ request, params: {}, context: {} } as never),
    ).rejects.toBeInstanceOf(Response);
  });
});
