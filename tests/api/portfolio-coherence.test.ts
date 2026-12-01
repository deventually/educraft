import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { signInAs, signedRequest } from "../helpers/session";
import { flatRoutes } from "../helpers/routes";
import { CH, LU, sampleDossier } from "../portfolio/fixtures";
import type { DossierData } from "~/lib/portfolio/types";

process.env.DATABASE_URL = "file::memory:";

const { generate } = vi.hoisted(() => ({ generate: vi.fn() }));
vi.mock("~/lib/ai/provider", () => ({ providerForModel: () => ({ id: "fake", generate }) }));

let repo: typeof import("~/server/repositories/portfolio.server");
let route: typeof import("~/routes/portfolio.$id.coherence");
let overview: typeof import("~/routes/portfolio.$id");

beforeAll(async () => {
  repo = await import("~/server/repositories/portfolio.server");
  route = await import("~/routes/portfolio.$id.coherence");
  overview = await import("~/routes/portfolio.$id");
});

beforeEach(async () => {
  generate.mockReset();
  await signInAs({ id: "teacher-rd", name: "R" });
});

const LU2 = "00000000-0000-4000-8000-000000000002";

/** Two chapters that disagree on the size of the same group. */
function dossier(chapters = 2): DossierData {
  const d = sampleDossier();
  d.framework.outcomes.push({
    id: LU2,
    code: "LU3",
    title: "Ontwerpen",
    criteria: [],
    requiredEvidence: [],
  });
  d.chapters = [
    { id: CH, outcomeId: LU, text: "Klas 2B telt 28 studenten.", aiDrafted: false },
    {
      id: "ch-2",
      outcomeId: LU2,
      text:
        chapters === 2 ? "Voor klas 2B, een groep van 32 studenten, ontwierp ik de module." : "",
      aiDrafted: false,
    },
  ];
  return d;
}

const request = (body = "") =>
  signedRequest("http://localhost/x", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: "lang=nl" },
    body,
  });
const act = async (id: string) =>
  (await route.action({ request: request(), params: { id } } as never)) as Record<string, unknown>;

const finding = (quotes: { chapter: string; text: string }[]) => ({
  kind: "contradiction",
  title: "Hoe groot is klas 2B?",
  explain: "De ene keer 28, de andere keer 32 studenten.",
  quotes,
});

describe("de rode draad — the server half", () => {
  it("is a resource route of the workplace", () => {
    expect(flatRoutes().map((r) => r.file)).toContain("routes/portfolio.$id.coherence.tsx");
  });

  it("returns only findings whose quotes stand in the chapters, and stores nothing", async () => {
    const mine = await repo.createDossier("teacher-rd", "R", dossier());
    generate.mockResolvedValue({
      text: JSON.stringify({
        findings: [
          finding([
            { chapter: "H1", text: "Klas 2B telt 28 studenten." },
            { chapter: "H2", text: "een groep van 32 studenten" },
          ]),
          finding([
            { chapter: "H1", text: "Klas 2B telt 30 studenten." },
            { chapter: "H2", text: "een groep van 32 studenten" },
          ]),
        ],
      }),
    });
    const r = await act(mine.id);
    expect(r).toMatchObject({ ok: true, dropped: 1 });
    expect(r.findings).toEqual([
      {
        kind: "contradiction",
        title: "Hoe groot is klas 2B?",
        explain: "De ene keer 28, de andere keer 32 studenten.",
        quotes: [
          { outcomeId: LU, text: "Klas 2B telt 28 studenten." },
          { outcomeId: LU2, text: "een groep van 32 studenten" },
        ],
      },
    ]);
    const after = await repo.getDossier("teacher-rd", mine.id);
    expect(after?.data).toEqual(mine.data);
  });

  it("asks nothing of the model with fewer than two chapters", async () => {
    const mine = await repo.createDossier("teacher-rd", "R", dossier(1));
    const r = await act(mine.id);
    expect(r).toMatchObject({ ok: false });
    expect(String(r.error)).toMatch(/twee hoofdstukken/);
    expect(generate).not.toHaveBeenCalled();
  });

  it("says so when the answer is unusable", async () => {
    const mine = await repo.createDossier("teacher-rd", "R", dossier());
    generate.mockResolvedValue({ text: "Sorry." });
    expect(await act(mine.id)).toMatchObject({ ok: false });
  });

  it("refuses another teacher's dossier", async () => {
    const theirs = await repo.createDossier("someone-else", "S", dossier());
    await expect(act(theirs.id)).rejects.toBeInstanceOf(Response);
    expect(generate).not.toHaveBeenCalled();
  });

  it("tells the dossier page whether the red thread can run", async () => {
    const ready = await repo.createDossier("teacher-rd", "R", dossier());
    const notYet = await repo.createDossier("teacher-rd", "R", dossier(1));
    const load = (id: string) =>
      overview.loader({
        request: signedRequest("http://localhost/x", { headers: { Cookie: "lang=nl" } }),
        params: { id },
      } as never);
    expect((await load(ready.id)).coherenceReady).toBe(true);
    expect((await load(notYet.id)).coherenceReady).toBe(false);
  });
});
