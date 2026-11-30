import { describe, expect, it } from "vitest";
import { pileNeeds, pileSorted } from "~/lib/portfolio/pile";
import { C2, LU, sampleDossier } from "./fixtures";

/** BDB step 4: what the form still asks for, and what is on the pile, sorted. Pure, no AI. */
describe("pileNeeds", () => {
  it("lists every required line that has no evidence yet, with its outcome", () => {
    const d = sampleDossier();
    d.evidence = [];
    expect(pileNeeds(d)).toEqual([
      { outcomeId: LU, line: "Feedback van de werkplekbegeleider", feedback: true },
      { outcomeId: LU, line: "Opname van de les", feedback: false },
    ]);
  });

  it("leaves out a line that evidence already covers, also by a guess from its kind", () => {
    // The sample's feedback item is linked to C1 of LU1: a guess for the feedback line.
    expect(pileNeeds(sampleDossier()).map((n) => n.line)).toEqual(["Opname van de les"]);
  });

  it("never counts feedback a tool made as someone's feedback", () => {
    const d = sampleDossier();
    d.evidence[0] = { ...d.evidence[0]!, sourceGenerationId: "gen-1" };
    expect(pileNeeds(d).map((n) => n.line)).toContain("Feedback van de werkplekbegeleider");
  });
});

describe("pileSorted", () => {
  it("groups the evidence per learning outcome, and keeps what has no criterion apart", () => {
    const d = sampleDossier();
    d.evidence.push(
      { id: "e2", title: "Lesplan", kind: "lesson-plan", text: "x", criterionIds: [C2] },
      { id: "e3", title: "Losse notities", kind: "other", text: "y", criterionIds: [] },
    );
    expect(pileSorted(d)).toEqual({
      count: 3,
      groups: [
        { outcomeId: LU, titles: ["Feedback werkplekbegeleider", "Lesplan"] },
        { outcomeId: null, titles: ["Losse notities"] },
      ],
    });
  });

  it("is empty on an empty pile", () => {
    const d = sampleDossier();
    d.evidence = [];
    expect(pileSorted(d)).toEqual({ count: 0, groups: [] });
  });
});
