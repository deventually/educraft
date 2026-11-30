import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { C1, C2, LU, sampleDossier } from "../portfolio/fixtures";
import type { DossierData } from "~/lib/portfolio/types";

process.env.DATABASE_URL = "file::memory:";

const { generate, currentUser, quota } = vi.hoisted(() => ({
  generate: vi.fn(),
  currentUser: { value: { id: "teacher-c", name: "C", email: null, role: "teacher" } as never },
  quota: { ok: true },
}));
vi.mock("~/lib/ai/provider", () => ({ providerForModel: () => ({ id: "fake", generate }) }));
vi.mock("~/server/auth.server", () => ({
  requireUser: vi.fn(async () => currentUser.value),
  requireRole: vi.fn(async () => currentUser.value),
}));
vi.mock("~/server/repositories/usage.server", () => ({
  checkQuota: vi.fn(async () => ({ ok: quota.ok })),
  recordUsage: vi.fn(async () => {}),
}));
vi.mock("~/server/availability.server", () => ({
  effectiveDefaultModel: vi.fn(async () => "claude-sonnet-5-5"),
  getAvailableTools: vi.fn(async () => []),
  effectiveFeatures: vi.fn(async () => ({ portfolio: { on: true, source: "default" } })),
}));

let coach: typeof import("~/server/portfolioCoach.server");
let repo: typeof import("~/server/repositories/portfolio.server");
let outcomeRoute: typeof import("~/routes/portfolio.$id.outcome.$outcomeId");

beforeAll(async () => {
  coach = await import("~/server/portfolioCoach.server");
  repo = await import("~/server/repositories/portfolio.server");
  outcomeRoute = await import("~/routes/portfolio.$id.outcome.$outcomeId");
});

beforeEach(() => {
  generate.mockReset();
  quota.ok = true;
});

const user = { id: "teacher-c", name: "C", email: null, role: "teacher" } as never;

function confirmed(d: DossierData = sampleDossier()): DossierData {
  return { ...d, framework: { ...d.framework, confirmedAt: 1 } };
}

const goodAnswer = JSON.stringify({
  criteria: [
    {
      key: "K1",
      verdict: "shown",
      quote: "Mijn les begon met een vraag.",
      strengthen: [],
      evidenceNeeded: [],
    },
    {
      key: "K2",
      verdict: "missing",
      gap: "Geen beginsituatie.",
      strengthen: ["Beschrijf de groep."],
      evidenceNeeded: [],
    },
  ],
  overall: "Helder begin.",
});

const oneProposal = JSON.stringify({
  suggestions: [
    {
      quote: "Mijn les begon met een vraag.",
      issue: "style",
      explanation: "Welke vraag?",
      suggestion: "Mijn les begon met een vraag over hun stage.",
    },
  ],
});

/** The coach and the proofreader answer by their own prompt, whatever order they run in. */
function answerBoth(coachText = goodAnswer, proofText = oneProposal) {
  generate.mockImplementation(async ({ system }: { system: string }) =>
    system.includes("Proeflezer") ? { text: proofText } : { text: coachText },
  );
}

describe("reviewOutcome", () => {
  it("refuses before the framework is confirmed, and for an empty chapter", async () => {
    expect(await coach.reviewOutcome(user, sampleDossier(), LU, "nl")).toEqual({
      ok: false,
      error: "not-confirmed",
    });
    const empty = confirmed();
    empty.chapters = [];
    expect(await coach.reviewOutcome(user, empty, LU, "nl")).toEqual({
      ok: false,
      error: "empty-chapter",
    });
    expect(generate).not.toHaveBeenCalled();
  });

  it("refuses over the daily quota without calling the model", async () => {
    quota.ok = false;
    expect(await coach.reviewOutcome(user, confirmed(), LU, "nl")).toEqual({
      ok: false,
      error: "quota",
    });
    expect(generate).not.toHaveBeenCalled();
  });

  it("stores the checked review and logs the AI use; never touches a status", async () => {
    generate.mockResolvedValueOnce({ text: goodAnswer });
    const r = await coach.reviewOutcome(user, confirmed(), LU, "nl", 42);
    if (!r.ok) throw new Error(r.error);
    expect(r.data.reviews?.[LU]).toMatchObject({ at: 42, model: "claude-sonnet-5-5" });
    expect(r.review.criteria.map((c) => c.criterionId)).toEqual([C1, C2]);
    expect(r.data.aiLog.at(-1)).toEqual({
      at: 42,
      action: "review",
      outcomeId: LU,
      model: "claude-sonnet-5-5",
    });
    expect(r.data.status).toEqual(sampleDossier().status);
    const call = generate.mock.calls[0]![0];
    expect(call.system).toContain("Voice & Bounds");
    expect(call.messages[0].content).toContain("<chapter>");
    expect(call.temperature).toBe(0);
  });

  it("marks a review made on a provisional framework (BDB/BKE plan, PR 3)", async () => {
    generate.mockResolvedValue({ text: goodAnswer });
    const d = confirmed();
    d.framework = { ...d.framework, national: true, provisional: true };
    const r = await coach.reviewOutcome(user, d, LU, "nl", 42);
    if (!r.ok) throw new Error(r.error);
    expect(r.data.reviews?.[LU]?.provisional).toBe(true);
    const own = await coach.reviewOutcome(user, confirmed(), LU, "nl", 42);
    if (!own.ok) throw new Error(own.error);
    expect(own.data.reviews?.[LU]?.provisional).toBeUndefined();
  });

  it("retries once on an unusable answer, then gives up", async () => {
    generate
      .mockResolvedValueOnce({ text: "geen json" })
      .mockResolvedValueOnce({ text: goodAnswer });
    expect((await coach.reviewOutcome(user, confirmed(), LU, "nl")).ok).toBe(true);
    generate.mockReset();
    generate.mockResolvedValue({ text: "geen json" });
    expect(await coach.reviewOutcome(user, confirmed(), LU, "nl")).toEqual({
      ok: false,
      error: "failed",
    });
    expect(generate).toHaveBeenCalledTimes(2);
  });

  it("reports a provider error as failed", async () => {
    generate.mockRejectedValue(new Error("overloaded"));
    expect(await coach.reviewOutcome(user, confirmed(), LU, "nl")).toEqual({
      ok: false,
      error: "failed",
    });
  });
});

describe("outcome route — the coach reads (one button)", () => {
  function post(fields: Record<string, string>) {
    return new Request("http://localhost/x", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(fields).toString(),
    });
  }

  it("reads content and language in one go; the page shows both", async () => {
    const mine = await repo.createDossier("teacher-c", "C", confirmed());
    answerBoth();
    const r = await outcomeRoute.action({
      request: post({ intent: "read", outcomeId: LU }),
      params: { id: mine.id, outcomeId: LU },
    } as never);
    expect(r).toEqual({ ok: true, intent: "read", proposals: 1 });
    expect(generate).toHaveBeenCalledTimes(2);
    const page = await outcomeRoute.loader({
      request: new Request("http://localhost/x"),
      params: { id: mine.id, outcomeId: LU },
    } as never);
    expect(page.stored).toMatchObject({ modelName: "Claude Sonnet 5.5" });
    expect(page.stored?.overall).toBe("Helder begin.");
    // The advice per criterion reaches the page through the criterion's thread.
    expect(page.threads.every((th) => th.review !== undefined)).toBe(true);
    expect(page.proofread?.suggestions).toEqual([
      expect.objectContaining({ index: 0, quote: "Mijn les begon met een vraag." }),
    ]);
  });

  it("reads only the language before the framework is confirmed, and says so", async () => {
    const mine = await repo.createDossier("teacher-c", "C", sampleDossier());
    generate.mockResolvedValue({ text: oneProposal });
    const r = await outcomeRoute.action({
      request: post({ intent: "read", outcomeId: LU }),
      params: { id: mine.id, outcomeId: LU },
    } as never);
    expect(r).toEqual({ ok: true, intent: "read", proposals: 1, missed: "content" });
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it("keeps the half that worked and says which half did not", async () => {
    const mine = await repo.createDossier("teacher-c", "C", confirmed());
    answerBoth(goodAnswer, "kapot");
    const r = await outcomeRoute.action({
      request: post({ intent: "read", outcomeId: LU }),
      params: { id: mine.id, outcomeId: LU },
    } as never);
    expect(r).toEqual({ ok: true, intent: "read", missed: "language" });
    const saved = await repo.getDossier("teacher-c", mine.id);
    expect(saved?.data.reviews?.[LU]).toBeDefined();
    expect(saved?.data.proofreads?.[LU]).toBeUndefined();
  });

  it("no longer knows the two separate buttons", async () => {
    const mine = await repo.createDossier("teacher-c", "C", confirmed());
    for (const intent of ["review", "proofread"]) {
      const r = await outcomeRoute.action({
        request: post({ intent, outcomeId: LU }),
        params: { id: mine.id, outcomeId: LU },
      } as never);
      expect(r).toMatchObject({ ok: false });
    }
    expect(generate).not.toHaveBeenCalled();
  });

  it("stops when the teacher left and chose to stop: no model call, nothing stored", async () => {
    const mine = await repo.createDossier("teacher-c", "C", confirmed());
    const { cancelAiCall } = await import("~/server/aiCalls.server");
    cancelAiCall("teacher-c", "call-coach-stop");
    const r = await outcomeRoute.action({
      request: post({ intent: "read", outcomeId: LU, aiCall: "call-coach-stop" }),
      params: { id: mine.id, outcomeId: LU },
    } as never);
    expect(r).toMatchObject({ ok: false });
    expect(generate).not.toHaveBeenCalled();
    expect((await repo.getDossier("teacher-c", mine.id))?.data.reviews?.[LU]).toBeUndefined();
  });

  it("returns a localized error when the coach cannot read", async () => {
    const d = confirmed();
    d.chapters = [];
    const mine = await repo.createDossier("teacher-c", "C", d);
    const r = await outcomeRoute.action({
      request: post({ intent: "read", outcomeId: LU }),
      params: { id: mine.id, outcomeId: LU },
    } as never);
    expect(r).toEqual({ ok: false, error: expect.stringContaining("hoofdstuk") });
    generate.mockResolvedValue({ text: "kapot" });
    const full = await repo.createDossier("teacher-c", "C", confirmed());
    const failed = await outcomeRoute.action({
      request: post({ intent: "read", outcomeId: LU }),
      params: { id: full.id, outcomeId: LU },
    } as never);
    expect(failed).toMatchObject({ ok: false });
  });
});

describe("proofreadOutcome", () => {
  const proposal = (quote: string, suggestion: string) =>
    JSON.stringify({
      suggestions: [{ quote, issue: "style", explanation: "Korter.", suggestion }],
    });

  it("needs a chapter, not a confirmed framework, and respects the quota", async () => {
    const empty = sampleDossier();
    empty.chapters = [];
    expect(await coach.proofreadOutcome(user, empty, LU, "nl")).toEqual({
      ok: false,
      error: "empty-chapter",
    });
    quota.ok = false;
    expect(await coach.proofreadOutcome(user, sampleDossier(), LU, "nl")).toEqual({
      ok: false,
      error: "quota",
    });
    expect(generate).not.toHaveBeenCalled();
  });

  it("stores only checked proposals and logs the AI use", async () => {
    generate.mockResolvedValueOnce({
      text: JSON.stringify({
        suggestions: [
          {
            quote: "Mijn les begon met een vraag.",
            issue: "style",
            explanation: "Welke vraag?",
            suggestion: "Mijn les begon met een vraag over hun stage.",
          },
          { quote: "Niet in het hoofdstuk.", issue: "style", explanation: "x", suggestion: "y" },
        ],
      }),
    });
    const r = await coach.proofreadOutcome(user, sampleDossier(), LU, "nl", 9);
    if (!r.ok) throw new Error(r.error);
    expect(r.dropped).toBe(1);
    expect(r.data.proofreads?.[LU]).toMatchObject({ at: 9, model: "claude-sonnet-5-5" });
    expect(r.data.proofreads?.[LU]?.suggestions).toHaveLength(1);
    expect(r.data.aiLog.at(-1)).toEqual({
      at: 9,
      action: "proofread",
      outcomeId: LU,
      model: "claude-sonnet-5-5",
    });
    // Proposals only: the chapter itself is untouched until the teacher takes one over.
    expect(r.data.chapters).toEqual(sampleDossier().chapters);
    const call = generate.mock.calls[0]![0];
    expect(call.system).toContain("Voice & Bounds");
    expect(call.system).toContain("Proeflezer");
    expect(call.messages[0].content).toContain("<chapter>\nMijn les begon met een vraag.");
  });

  it("retries once on an unusable answer, then gives up", async () => {
    generate
      .mockResolvedValueOnce({ text: "geen json" })
      .mockResolvedValueOnce({ text: proposal("Mijn les", "De les") });
    expect((await coach.proofreadOutcome(user, sampleDossier(), LU, "nl")).ok).toBe(true);
    generate.mockReset();
    generate.mockResolvedValue({ text: "geen json" });
    expect(await coach.proofreadOutcome(user, sampleDossier(), LU, "nl")).toEqual({
      ok: false,
      error: "failed",
    });
  });
});

describe("reviewDossier", () => {
  const LU2 = "00000000-0000-4000-8000-000000000002";
  const C3 = "00000000-0000-4000-8000-0000000000c3";
  function twoOutcomes(): DossierData {
    const d = confirmed();
    return {
      ...d,
      framework: {
        ...d.framework,
        outcomes: [
          ...d.framework.outcomes,
          {
            id: LU2,
            code: "LU2",
            title: "Toetsen",
            criteria: [{ id: C3, text: "Toets." }],
            requiredEvidence: [],
          },
        ],
      },
    };
  }
  const oneCriterion = JSON.stringify({
    criteria: [{ key: "K1", verdict: "partial", strengthen: [], evidenceNeeded: [] }],
    overall: "Toetsen: begin gemaakt.",
  });

  it("refuses before the framework is confirmed, or when no chapter has text", async () => {
    expect(await coach.reviewDossier(user, sampleDossier(), "nl")).toEqual({
      ok: false,
      error: "not-confirmed",
    });
    const empty = confirmed();
    empty.chapters = [];
    expect(await coach.reviewDossier(user, empty, "nl")).toEqual({
      ok: false,
      error: "empty-chapter",
    });
    expect(generate).not.toHaveBeenCalled();
  });

  it("reviews every chapter with text, skips empty ones, and stores each review", async () => {
    generate.mockResolvedValueOnce({ text: goodAnswer });
    const r = await coach.reviewDossier(user, twoOutcomes(), "nl", 5);
    if (!r.ok) throw new Error(r.error);
    expect(r.reviewed).toEqual([LU]);
    expect(r.skipped).toEqual([LU2]);
    expect(r.failed).toEqual([]);
    expect(Object.keys(r.data.reviews ?? {})).toEqual([LU]);
    expect(r.data.aiLog.filter((e) => e.action === "review")).toHaveLength(1);
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it("marks each review as provisional on a provisional framework", async () => {
    const d = twoOutcomes();
    d.framework.provisional = true;
    generate.mockResolvedValueOnce({ text: goodAnswer });
    const r = await coach.reviewDossier(user, d, "nl", 5);
    if (!r.ok) throw new Error(r.error);
    expect(r.data.reviews?.[LU]?.provisional).toBe(true);
    const { dossierReviewOverview } = await import("~/server/portfolio.server");
    expect(dossierReviewOverview(r.data)[0]!.provisional).toBe(true);
  });

  it("keeps the reviews that worked when one chapter fails", async () => {
    const d = twoOutcomes();
    d.chapters = [
      ...d.chapters,
      { id: "ch2", outcomeId: LU2, text: "Ik maakte een toets.", aiDrafted: false },
    ];
    generate.mockImplementation(async ({ messages }) =>
      messages[0].content.includes("Toetsen") ? { text: oneCriterion } : { text: "kapot" },
    );
    const r = await coach.reviewDossier(user, d, "nl", 5);
    if (!r.ok) throw new Error(r.error);
    expect(r.reviewed).toEqual([LU2]);
    expect(r.failed).toEqual([LU]);
    expect(r.data.reviews?.[LU2]?.review.overall).toBe("Toetsen: begin gemaakt.");
  });
});

describe("overview route — review the whole dossier", () => {
  let overviewRoute: typeof import("~/routes/portfolio.$id");
  beforeAll(async () => {
    overviewRoute = await import("~/routes/portfolio.$id");
  });
  const post = (fields: Record<string, string>) =>
    new Request("http://localhost/x", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(fields).toString(),
    });

  it("reviews all chapters and the page shows an overview per outcome", async () => {
    const mine = await repo.createDossier("teacher-c", "C", confirmed());
    generate.mockResolvedValueOnce({ text: goodAnswer });
    const r = await overviewRoute.action({
      request: post({ intent: "reviewAll" }),
      params: { id: mine.id },
    } as never);
    expect(r).toEqual({ ok: true, intent: "reviewAll", reviewed: 1, failed: 0 });
    const page = await overviewRoute.loader({
      request: new Request("http://localhost/x"),
      params: { id: mine.id },
    } as never);
    expect(page.dossierReview).toEqual([
      expect.objectContaining({
        outcomeId: LU,
        shown: 1,
        partial: 0,
        missing: 1,
        overall: "Helder begin.",
        modelName: "Claude Sonnet 5.5",
      }),
    ]);
  });
});

describe("readOutcome — one button for content and language", () => {
  it("reads content and language together and stores both, each in the AI log", async () => {
    answerBoth();
    const r = await coach.readOutcome(user, confirmed(), LU, "nl", 7);
    if (!r.ok) throw new Error(r.error);
    expect(r.missed).toBeUndefined();
    expect(r.proposals).toBe(1);
    expect(r.data.reviews?.[LU]).toMatchObject({ at: 7, review: { overall: "Helder begin." } });
    expect(r.data.proofreads?.[LU]?.suggestions).toHaveLength(1);
    expect(
      r.data.aiLog
        .slice(-2)
        .map((e) => e.action)
        .sort(),
    ).toEqual(["proofread", "review"]);
    expect(generate).toHaveBeenCalledTimes(2);
  });

  it("reads only the language before the framework is confirmed", async () => {
    answerBoth();
    const r = await coach.readOutcome(user, sampleDossier(), LU, "nl", 7);
    if (!r.ok) throw new Error(r.error);
    expect(r.missed).toBe("content");
    expect(r.data.reviews?.[LU]).toBeUndefined();
    expect(r.data.proofreads?.[LU]).toBeDefined();
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it("keeps the content when the language fails, and the other way round", async () => {
    answerBoth(goodAnswer, "kapot");
    const lang = await coach.readOutcome(user, confirmed(), LU, "nl");
    if (!lang.ok) throw new Error(lang.error);
    expect(lang.missed).toBe("language");
    expect(lang.data.reviews?.[LU]).toBeDefined();
    expect(lang.data.proofreads?.[LU]).toBeUndefined();

    answerBoth("kapot", oneProposal);
    const content = await coach.readOutcome(user, confirmed(), LU, "nl");
    if (!content.ok) throw new Error(content.error);
    expect(content.missed).toBe("content");
    expect(content.data.reviews?.[LU]).toBeUndefined();
    expect(content.data.proofreads?.[LU]).toBeDefined();
  });

  it("fails when neither half worked, and refuses an empty chapter or a spent quota", async () => {
    answerBoth("kapot", "kapot");
    expect(await coach.readOutcome(user, confirmed(), LU, "nl")).toEqual({
      ok: false,
      error: "failed",
    });
    generate.mockReset();
    const empty = confirmed();
    empty.chapters = [];
    expect(await coach.readOutcome(user, empty, LU, "nl")).toEqual({
      ok: false,
      error: "empty-chapter",
    });
    quota.ok = false;
    expect(await coach.readOutcome(user, confirmed(), LU, "nl")).toEqual({
      ok: false,
      error: "quota",
    });
    expect(generate).not.toHaveBeenCalled();
  });
});
