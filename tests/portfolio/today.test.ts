import { describe, expect, it } from "vitest";
import * as edit from "~/lib/portfolio/edit";
import { criterionBlocks, todayItems } from "~/lib/portfolio/today";
import type { DossierData } from "~/lib/portfolio/types";
import { C1, C2, EV, LU, sampleDossier } from "./fixtures";

/** BDB step 3: one next step on "Vandaag", derived from the dossier, never stored, no AI. */
const confirmed = () => edit.confirmFramework(sampleDossier(), 1);

const review = (d: DossierData, verdict: "shown" | "partial" | "missing") => {
  d.reviews = {
    [LU]: {
      at: 1,
      model: "m",
      review: {
        overall: "",
        criteria: [{ criterionId: C2, verdict, quote: "", gap: "", strengthen: "" }],
      } as never,
    },
  };
  return d;
};

describe("todayItems", () => {
  it("asks to confirm the framework first", () => {
    const items = todayItems(sampleDossier());
    expect(items[0]).toEqual({ kind: "framework", minutes: 10 });
  });

  it("puts open spots before anything else once the framework stands", () => {
    const d = edit.writeChapter(
      confirmed(),
      LU,
      "Ik had [aanvullen: hoeveel] en [invullen] studenten.",
    );
    expect(todayItems(d)[0]).toEqual({ kind: "spots", outcomeId: LU, n: 2, minutes: 5 });
  });

  it("asks for the teacher's own mark where the coach sees a criterion shown", () => {
    const d = review(confirmed(), "shown");
    expect(todayItems(d)).toContainEqual({ kind: "tick", outcomeId: LU, n: 1, minutes: 2 });
  });

  it("asks the coach to read a chapter it has not read yet", () => {
    expect(todayItems(confirmed())).toContainEqual({ kind: "read", outcomeId: LU, minutes: 2 });
    expect(todayItems(review(confirmed(), "partial")).some((i) => i.kind === "read")).toBe(false);
  });

  it("names required evidence the form asks for and that is not there", () => {
    expect(todayItems(confirmed())).toContainEqual({
      kind: "required",
      outcomeId: LU,
      detail: "Opname van de les",
      minutes: 5,
    });
  });

  it("leads to writing when evidence is there but the chapter is empty, or to beginning", () => {
    const d = confirmed();
    d.chapters = [];
    expect(todayItems(d)).toContainEqual({ kind: "write", outcomeId: LU, minutes: 15 });
    d.evidence = [];
    expect(todayItems(d)).toContainEqual({ kind: "begin", outcomeId: LU, minutes: 10 });
  });

  it("leads to handing in once every criterion is shown, and nothing else is open", () => {
    let d = review(confirmed(), "partial");
    d.evidence[0]!.criterionIds = [C1, C2];
    d.evidence[0]!.requirements = [{ outcomeId: LU, line: "Opname van de les" }];
    d = edit.setStatus(d, C2, "shown");
    expect(todayItems(d)).toEqual([{ kind: "finish", minutes: 10 }]);
  });
});

describe("criterionBlocks", () => {
  it("gives one block per criterion: empty, evidence or text, coach sees it, you ticked it", () => {
    const d = review(confirmed(), "shown");
    d.status = {};
    expect(criterionBlocks(d, d.framework.outcomes[0]!)).toEqual(["started", "coach"]);
    d.status[C2] = "shown";
    d.evidence = d.evidence.filter((e) => e.id !== EV);
    d.chapters = [];
    d.reviews = {};
    expect(criterionBlocks(d, d.framework.outcomes[0]!)).toEqual(["empty", "mine"]);
  });
});
