import { describe, expect, it } from "vitest";
import { criterionThreads } from "~/lib/portfolio/thread";
import type { CoachReview } from "~/lib/portfolio/types";
import { C1, C2, LU, sampleDossier } from "./fixtures";

const review = (criteria: CoachReview["criteria"]) => ({
  [LU]: { at: 1, model: "m", review: { overall: "", criteria } },
});

describe("criterionThreads — evidence, text and verdict per criterion", () => {
  it("lists every criterion of the outcome, in order, with its evidence and the teacher's mark", () => {
    const d = sampleDossier();
    const threads = criterionThreads(d, d.framework.outcomes[0]!);
    expect(threads.map((t) => t.criterionId)).toEqual([C1, C2]);
    expect(threads[0]).toMatchObject({ evidence: ["Feedback werkplekbegeleider"], shown: true });
    expect(threads[1]).toMatchObject({ evidence: [], shown: false });
  });

  it("does not know whether a criterion is in the text before the coach read the chapter", () => {
    const d = sampleDossier();
    const [first] = criterionThreads(d, d.framework.outcomes[0]!);
    expect(first).toMatchObject({ inText: "unknown" });
    expect(first?.review).toBeUndefined();
  });

  it("says nothing is in the text of an empty chapter", () => {
    const d = sampleDossier();
    d.chapters = [];
    expect(criterionThreads(d, d.framework.outcomes[0]!).map((t) => t.inText)).toEqual([
      "no",
      "no",
    ]);
  });

  it("finds a criterion in the text when the coach's quote still stands in the chapter", () => {
    const d = sampleDossier();
    d.reviews = review([
      {
        criterionId: C1,
        verdict: "shown",
        quote: "Mijn les begon met een vraag.",
        strengthen: [],
        evidenceNeeded: [],
      },
      { criterionId: C2, verdict: "missing", strengthen: [], evidenceNeeded: [] },
    ]);
    const [first, second] = criterionThreads(d, d.framework.outcomes[0]!);
    expect(first).toMatchObject({ inText: "yes", quote: "Mijn les begon met een vraag." });
    expect(first?.review?.verdict).toBe("shown");
    // The coach read the chapter and did not find it.
    expect(second).toMatchObject({ inText: "no" });
    expect(second?.quote).toBeUndefined();
  });

  it("no longer points at a quote the teacher has rewritten", () => {
    const d = sampleDossier();
    d.reviews = review([
      {
        criterionId: C1,
        verdict: "shown",
        quote: "Een zin die er niet meer staat.",
        strengthen: [],
        evidenceNeeded: [],
      },
    ]);
    const [first] = criterionThreads(d, d.framework.outcomes[0]!);
    expect(first).toMatchObject({ inText: "unknown" });
    expect(first?.quote).toBeUndefined();
  });

  it("reads the form's outline: a section with text under its heading covers its criteria", () => {
    const d = sampleDossier();
    d.framework.outcomes[0]!.outline = [
      { id: "s1", title: "Opbouw", criterionIds: [C1] },
      { id: "s2", title: "Beginsituatie", criterionIds: [C2] },
    ];
    d.chapters[0]!.text = "## Opbouw\n\nMijn les had drie delen.\n\n## Beginsituatie\n\n";
    expect(criterionThreads(d, d.framework.outcomes[0]!).map((t) => t.inText)).toEqual([
      "yes",
      "no",
    ]);
  });
});
