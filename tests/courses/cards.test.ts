import { describe, expect, it } from "vitest";
import {
  acceptsCard,
  activePart,
  cardOutcomes,
  copyCardTo,
  duplicateCard,
  NEW_OUTCOME,
  setCardActive,
  suggestOutcomes,
} from "~/lib/courses/cards";
import { CourseDataSchema } from "~/lib/courses/schema";
import type { CourseData } from "~/lib/courses/types";
import { ACT1, ACT2, alignedCourse, itemizedCourse, LO1, LO2, QUIZ, TEST1 } from "./fixtures";

const valid = (d: CourseData) => CourseDataSchema.parse(d);
const ids = (d: CourseData) => [...d.activities, ...d.assessments].map((c) => c.id);

/** A second design: a workshop with one outcome that reads like LO2 and one of its own. */
function workshop(): CourseData {
  return {
    size: "workshop",
    outcomes: [
      { id: "w-lo-a", text: "Je kunt een database bevragen." },
      { id: "w-lo-b", text: "  je legt NORMALISEREN uit " },
    ],
    activities: [],
    assessments: [],
  };
}

describe("setCardActive: a card that does not count, for now", () => {
  it("marks a lesson or a test inactive, and active again", () => {
    const off = setCardActive(alignedCourse(), ACT1, false);
    expect(off.activities[0]?.inactive).toBe(true);
    expect(valid(off).activities[0]?.inactive).toBe(true);
    const test = setCardActive(off, TEST1, false);
    expect(test.assessments[1]?.inactive).toBe(true);
    const on = setCardActive(test, ACT1, true);
    expect(on.activities[0]).not.toHaveProperty("inactive");
  });

  it("leaves its input untouched and refuses an unknown card", () => {
    const d = alignedCourse();
    setCardActive(d, ACT1, false);
    expect(d).toEqual(alignedCourse());
    expect(() => setCardActive(d, "nope", false)).toThrow();
  });
});

describe("activePart: the design as the checks see it", () => {
  it("leaves out inactive lessons and tests, and keeps the rest", () => {
    const d = setCardActive(setCardActive(alignedCourse(), ACT2, false), QUIZ, false);
    const active = activePart(d);
    expect(active.activities.map((a) => a.id)).toEqual([ACT1]);
    expect(active.assessments.map((a) => a.id)).toEqual([TEST1]);
    expect(active.outcomes).toEqual(d.outcomes);
  });

  it("is the same design when every card is active", () => {
    const d = alignedCourse();
    expect(activePart(d)).toBe(d);
  });
});

describe("duplicateCard: a copy right next to the original", () => {
  it("places a lesson's copy after it, with a fresh id and the given title", () => {
    const d = duplicateCard(alignedCourse(), ACT1, "Les normaliseren (kopie)");
    expect(d.activities.map((a) => a.title)).toEqual([
      "Les normaliseren",
      "Les normaliseren (kopie)",
      "Opdracht datamodel",
    ]);
    const [original, copy] = d.activities;
    expect(copy?.id).not.toBe(original?.id);
    expect({ ...copy, id: original?.id, title: original?.title }).toEqual(original);
    expect(() => valid(d)).not.toThrow();
  });

  it("gives a test's questions and parts fresh ids too, so the graph stays consistent", () => {
    const source = itemizedCourse();
    source.assessments[1]!.parts = [{ id: "p-1", title: "Ontwerp", outcomeIds: [LO1] }];
    const d = duplicateCard(source, TEST1, "Eindopdracht (kopie)");
    expect(() => valid(d)).not.toThrow();
    const copy = d.assessments[2]!;
    expect(copy.title).toBe("Eindopdracht (kopie)");
    expect(copy.items?.map((i) => i.label)).toEqual(["1", "2", "3", "4"]);
    expect(copy.items?.map((i) => i.id)).not.toContain("q-1");
    expect(copy.parts?.[0]).toMatchObject({ title: "Ontwerp", outcomeIds: [LO1] });
    expect(copy.parts?.[0]?.id).not.toBe("p-1");
  });

  it("makes an inactive card's copy active", () => {
    const d = duplicateCard(setCardActive(alignedCourse(), ACT1, false), ACT1, "Kopie");
    expect(d.activities[1]).not.toHaveProperty("inactive");
  });

  it("cuts a long title to the limit and refuses an unknown card", () => {
    const d = duplicateCard(alignedCourse(), ACT1, "x".repeat(300));
    expect(d.activities[1]?.title).toHaveLength(200);
    expect(() => duplicateCard(alignedCourse(), "nope", "x")).toThrow();
  });
});

describe("acceptsCard: what a design can hold, by its size", () => {
  it("lets a course and a workshop hold both, a single lesson no test, a single test no lesson", () => {
    const of = (size?: CourseData["size"]) => ({ ...alignedCourse(), size });
    expect(acceptsCard(of(), "activity") && acceptsCard(of(), "assessment")).toBe(true);
    expect(acceptsCard(of("workshop"), "assessment")).toBe(true);
    expect(acceptsCard(of("lesson"), "assessment")).toBe(false);
    expect(acceptsCard(of("test"), "activity")).toBe(false);
  });

  it("lets a single lesson or single test hold only its one card", () => {
    const empty: CourseData = { size: "lesson", outcomes: [], activities: [], assessments: [] };
    expect(acceptsCard(empty, "activity")).toBe(true);
    const one = { ...empty, activities: [alignedCourse().activities[0]!] };
    expect(acceptsCard(one, "activity")).toBe(false);
    expect(copyCardTo(alignedCourse(), ACT2, one, { [LO1]: NEW_OUTCOME })).toEqual({
      ok: false,
      error: "not-accepted",
    });
  });
});

describe("cardOutcomes and suggestOutcomes: which outcomes go along, and where", () => {
  it("lists the outcomes a card uses, in the design's order", () => {
    const d = itemizedCourse();
    expect(cardOutcomes(d, TEST1).map((o) => o.id)).toEqual([LO1, LO2]);
    expect(cardOutcomes(d, ACT1).map((o) => o.id)).toEqual([LO2]);
    expect(cardOutcomes(d, "nope")).toEqual([]);
  });

  it("links an outcome to the target's outcome with the same text, else proposes a new one", () => {
    expect(suggestOutcomes(alignedCourse(), TEST1, workshop())).toEqual({
      [LO1]: NEW_OUTCOME,
      [LO2]: "w-lo-b",
    });
  });
});

describe("copyCardTo: a card into another design", () => {
  it("adds the lesson with the outcomes as chosen: linked, or new in the target", () => {
    const r = copyCardTo(alignedCourse(), ACT2, workshop(), { [LO1]: NEW_OUTCOME });
    if (!r.ok) throw new Error(r.error);
    expect(() => valid(r.data)).not.toThrow();
    expect(r.data.outcomes.map((o) => o.text)).toEqual([
      "Je kunt een database bevragen.",
      "  je legt NORMALISEREN uit ",
      "Je ontwerpt een datamodel.",
    ]);
    const added = r.data.outcomes[2]!;
    expect(added.bloom).toBe("create");
    expect(added.id).not.toBe(LO1);
    const lesson = r.data.activities[0]!;
    expect(lesson).toMatchObject({ title: "Opdracht datamodel", outcomeIds: [added.id] });
    expect(lesson.id).not.toBe(ACT2);
  });

  it("remaps a test's coverage, questions and parts, and drops the week in a design without weeks", () => {
    const source = itemizedCourse();
    source.assessments[1]!.parts = [{ id: "p-1", title: "Ontwerp", outcomeIds: [LO1, LO2] }];
    const r = copyCardTo(source, TEST1, workshop(), { [LO1]: "w-lo-a", [LO2]: "w-lo-b" });
    if (!r.ok) throw new Error(r.error);
    expect(() => valid(r.data)).not.toThrow();
    expect(r.data.outcomes).toHaveLength(2);
    const test = r.data.assessments[0]!;
    expect(test).not.toHaveProperty("week");
    expect(test.coverage.map((c) => c.outcomeId)).toEqual(["w-lo-a", "w-lo-b"]);
    expect(test.items?.map((i) => i.outcomeId)).toEqual(["w-lo-a", "w-lo-a", "w-lo-b", "w-lo-b"]);
    expect(test.parts?.[0]?.outcomeIds).toEqual(["w-lo-a", "w-lo-b"]);
  });

  it("keeps one link when two outcomes go to the same target outcome", () => {
    const source = alignedCourse();
    source.activities[0]!.outcomeIds = [LO1, LO2];
    const r = copyCardTo(source, ACT1, workshop(), { [LO1]: "w-lo-b", [LO2]: "w-lo-b" });
    if (!r.ok) throw new Error(r.error);
    expect(r.data.activities[0]?.outcomeIds).toEqual(["w-lo-b"]);
    const test = copyCardTo(source, TEST1, workshop(), { [LO1]: "w-lo-b", [LO2]: "w-lo-b" });
    if (!test.ok) throw new Error(test.error);
    expect(test.data.assessments[0]?.coverage).toEqual([{ outcomeId: "w-lo-b", bloom: "create" }]);
  });

  it("keeps the week in a course, and a discipline only when the target has one by that name", () => {
    const source: CourseData = {
      ...alignedCourse(),
      disciplines: [{ id: "d-1", name: "Webtech" }],
    };
    source.activities[0]!.disciplineId = "d-1";
    const target: CourseData = {
      ...alignedCourse(),
      outcomes: [],
      activities: [],
      assessments: [],
      disciplines: [{ id: "d-9", name: "webtech" }],
    };
    const r = copyCardTo(source, ACT1, target, { [LO2]: NEW_OUTCOME });
    if (!r.ok) throw new Error(r.error);
    expect(r.data.activities[0]).toMatchObject({ week: 1, disciplineId: "d-9" });
    const none = copyCardTo(
      source,
      ACT1,
      { ...target, disciplines: undefined },
      {
        [LO2]: NEW_OUTCOME,
      },
    );
    if (!none.ok) throw new Error(none.error);
    expect(none.data.activities[0]).not.toHaveProperty("disciplineId");
  });

  it("brings an inactive card along as active, and leaves both inputs untouched", () => {
    const source = setCardActive(alignedCourse(), ACT1, false);
    const target = workshop();
    const r = copyCardTo(source, ACT1, target, { [LO2]: "w-lo-b" });
    if (!r.ok) throw new Error(r.error);
    expect(r.data.activities[0]).not.toHaveProperty("inactive");
    expect(target).toEqual(workshop());
    expect(ids(source)).toEqual([ACT1, ACT2, QUIZ, TEST1]);
  });

  it("refuses an unknown card, a design that cannot hold it, and a choice that does not fit", () => {
    const w = workshop();
    expect(copyCardTo(alignedCourse(), "nope", w, {})).toEqual({ ok: false, error: "not-found" });
    expect(copyCardTo(alignedCourse(), TEST1, { ...w, size: "lesson" }, {})).toEqual({
      ok: false,
      error: "not-accepted",
    });
    // Every outcome the card uses needs a choice, and a link must point at the target's own.
    expect(copyCardTo(alignedCourse(), ACT1, w, {})).toEqual({ ok: false, error: "invalid" });
    expect(copyCardTo(alignedCourse(), ACT1, w, { [LO2]: LO2 })).toEqual({
      ok: false,
      error: "invalid",
    });
  });

  it("refuses a copy that would take the target past its limits", () => {
    const full: CourseData = {
      ...workshop(),
      outcomes: Array.from({ length: 30 }, (_, i) => ({ id: `o${i}`, text: `Uitkomst ${i}` })),
    };
    expect(copyCardTo(alignedCourse(), ACT1, full, { [LO2]: NEW_OUTCOME })).toEqual({
      ok: false,
      error: "limit",
    });
    const tests: CourseData = {
      ...workshop(),
      assessments: Array.from({ length: 30 }, (_, i) => ({
        id: `t${i}`,
        title: `Toets ${i}`,
        kind: "formative" as const,
        coverage: [],
      })),
    };
    expect(copyCardTo(alignedCourse(), QUIZ, tests, { [LO2]: "w-lo-b" })).toEqual({
      ok: false,
      error: "limit",
    });
  });
});
