import { describe, expect, it } from "vitest";
import { NEW_OUTCOME } from "~/lib/courses/cards";
import {
  detachFromCourse,
  placeInCourse,
  placeOutcomes,
  suggestPlacement,
} from "~/lib/courses/place";
import { CourseDataSchema } from "~/lib/courses/schema";
import type { CourseData } from "~/lib/courses/types";
import { ACT1, alignedCourse, LO1, LO2 } from "./fixtures";

const valid = (d: CourseData) => CourseDataSchema.parse(d);

/** A workshop of two cards: a lesson on one outcome and a test on both. */
function workshop(): CourseData {
  return {
    size: "workshop",
    schedule: { sessionMinutes: 90, groupSize: 24, deliveryMode: "online" },
    outcomes: [
      { id: "w-lo-a", text: "Je legt normaliseren uit.", bloom: "understand" },
      { id: "w-lo-b", text: "Je tekent een ERD.", criteria: [{ text: "Klopt." }] },
    ],
    activities: [
      { id: "w-act", title: "Normaliseren in een uur", kind: "lesson", outcomeIds: ["w-lo-a"] },
    ],
    assessments: [
      {
        id: "w-test",
        title: "Korte check",
        kind: "formative",
        coverage: [{ outcomeId: "w-lo-a" }, { outcomeId: "w-lo-b" }],
        items: [{ id: "w-q1", label: "1", outcomeId: "w-lo-b" }],
      },
    ],
    improvements: [
      {
        id: "imp-1",
        text: "Meer oefenen.",
        place: { kind: "course" },
        status: "open",
        source: "teacher",
      },
      {
        id: "imp-2",
        text: "Check korter.",
        place: { kind: "assessment", id: "w-test" },
        status: "open",
        source: "teacher",
      },
    ],
  };
}

function singleLesson(): CourseData {
  return {
    size: "lesson",
    outcomes: [{ id: "l-lo", text: "Je ontwerpt een datamodel." }],
    activities: [{ id: "l-act", title: "Datamodel", kind: "lesson", outcomeIds: ["l-lo"] }],
    assessments: [],
    improvements: [
      {
        id: "imp-l",
        text: "Ander voorbeeld.",
        place: { kind: "course" },
        status: "open",
        source: "teacher",
      },
    ],
  };
}

describe("placeOutcomes and suggestPlacement: what each outcome becomes in the course", () => {
  it("asks about every outcome of the design, also one no card uses", () => {
    const d = singleLesson();
    d.outcomes.push({ id: "l-lo-2", text: "Nog niet gebruikt." });
    expect(placeOutcomes(d).map((o) => o.id)).toEqual(["l-lo", "l-lo-2"]);
  });

  it("links an outcome to the course's one with the same text, else new", () => {
    expect(suggestPlacement(workshop(), alignedCourse())).toEqual({
      "w-lo-a": LO2,
      "w-lo-b": NEW_OUTCOME,
    });
  });
});

describe("placeInCourse: a workshop, single lesson or single test into a course", () => {
  const choices = { "w-lo-a": LO2, "w-lo-b": NEW_OUTCOME };

  it("moves a workshop in as one block, under its name, with its ids", () => {
    const r = placeInCourse({ name: "Workshop ERD", data: workshop() }, alignedCourse(), choices, {
      mode: "move",
    });
    if (!r.ok) throw new Error(r.error);
    const d = valid(r.data);
    expect(d.blocks).toHaveLength(1);
    const block = d.blocks?.[0];
    expect(block?.name).toBe("Workshop ERD");
    expect(block?.schedule).toEqual({ sessionMinutes: 90, groupSize: 24, deliveryMode: "online" });
    const lesson = d.activities.find((a) => a.id === "w-act");
    const test = d.assessments.find((a) => a.id === "w-test");
    expect(lesson?.blockId).toBe(block?.id);
    expect(test?.blockId).toBe(block?.id);
    expect(lesson?.outcomeIds).toEqual([LO2]);
    // The new outcome comes along with its criteria, under a new id.
    const added = d.outcomes.find((o) => o.text === "Je tekent een ERD.");
    expect(added?.id).not.toBe("w-lo-b");
    expect(added?.criteria).toEqual([{ text: "Klopt." }]);
    expect(test?.coverage.map((c) => c.outcomeId)).toEqual([LO2, added?.id]);
    expect(test?.items?.[0]).toMatchObject({ id: "w-q1", outcomeId: added?.id });
    expect(r.cardIds).toEqual(["w-act", "w-test"]);
  });

  it("takes the improvements along on a move, the design's own at its first card", () => {
    const r = placeInCourse({ name: "W", data: workshop() }, alignedCourse(), choices, {
      mode: "move",
    });
    if (!r.ok) throw new Error(r.error);
    expect(r.data.improvements?.map((i) => i.place)).toEqual([
      { kind: "activity", id: "w-act" },
      { kind: "assessment", id: "w-test" },
    ]);
  });

  it("copies with fresh ids and without improvements: the original stays as it is", () => {
    const source = workshop();
    const r = placeInCourse({ name: "W", data: source }, alignedCourse(), choices, {
      mode: "copy",
    });
    if (!r.ok) throw new Error(r.error);
    const d = valid(r.data);
    expect(d.activities.some((a) => a.id === "w-act")).toBe(false);
    expect(d.activities).toHaveLength(3);
    expect(d.improvements).toBeUndefined();
    expect(source).toEqual(workshop());
  });

  it("puts a single lesson in without a block, in the week the teacher chose", () => {
    const r = placeInCourse(
      { name: "Losse les", data: singleLesson() },
      alignedCourse(),
      { "l-lo": LO1 },
      { mode: "move", week: 3 },
    );
    if (!r.ok) throw new Error(r.error);
    const lesson = r.data.activities.find((a) => a.id === "l-act");
    expect(lesson).toMatchObject({ week: 3, outcomeIds: [LO1] });
    expect(lesson).not.toHaveProperty("blockId");
    expect(r.data.blocks).toBeUndefined();
    expect(r.data.improvements?.[0]?.place).toEqual({ kind: "activity", id: "l-act" });
  });

  it("keeps an inactive card inactive on a move", () => {
    const d = singleLesson();
    d.activities[0]!.inactive = true;
    const r = placeInCourse(
      { name: "L", data: d },
      alignedCourse(),
      { "l-lo": LO1 },
      {
        mode: "move",
      },
    );
    if (!r.ok) throw new Error(r.error);
    expect(r.data.activities.find((a) => a.id === "l-act")?.inactive).toBe(true);
  });

  it("refuses a target that is no course, a course as source, and a missing choice", () => {
    const into = (target: CourseData, source = workshop(), c: Record<string, string> = choices) =>
      placeInCourse({ name: "W", data: source }, target, c, { mode: "move" });
    expect(into({ ...alignedCourse(), size: "workshop" })).toEqual({
      ok: false,
      error: "not-course",
    });
    expect(into(alignedCourse(), alignedCourse(), {})).toEqual({ ok: false, error: "not-loose" });
    expect(into(alignedCourse(), workshop(), { "w-lo-a": LO2 })).toEqual({
      ok: false,
      error: "invalid",
    });
    expect(into(alignedCourse(), workshop(), { "w-lo-a": LO2, "w-lo-b": "nope" })).toEqual({
      ok: false,
      error: "invalid",
    });
  });

  it("refuses when the course would hold too many outcomes", () => {
    const full = alignedCourse();
    for (let i = full.outcomes.length; i < 30; i++)
      full.outcomes.push({ id: `x-${i}`, text: `Uitkomst ${i}` });
    expect(
      placeInCourse(
        { name: "W", data: workshop() },
        full,
        { "w-lo-a": LO2, "w-lo-b": NEW_OUTCOME },
        {
          mode: "move",
        },
      ),
    ).toEqual({ ok: false, error: "limit" });
  });
});

describe("detachFromCourse: a card or a block out of the course, as its own design", () => {
  const placed = () => {
    const r = placeInCourse(
      { name: "Workshop ERD", data: workshop() },
      alignedCourse(),
      { "w-lo-a": LO2, "w-lo-b": NEW_OUTCOME },
      { mode: "move", week: 2 },
    );
    if (!r.ok) throw new Error(r.error);
    return r.data;
  };

  it("takes a whole block out as a workshop with its name and schedule", () => {
    const r = detachFromCourse(placed(), "w-test");
    if (!r.ok) throw new Error(r.error);
    expect(r.name).toBe("Workshop ERD");
    const loose = valid(r.loose);
    expect(loose.size).toBe("workshop");
    expect(loose.schedule).toEqual({ sessionMinutes: 90, groupSize: 24, deliveryMode: "online" });
    expect(loose.activities.map((a) => a.id)).toEqual(["w-act"]);
    expect(loose.assessments.map((a) => a.id)).toEqual(["w-test"]);
    expect(loose.activities[0]).not.toHaveProperty("week");
    expect(loose.activities[0]).not.toHaveProperty("blockId");
    expect(loose.outcomes.map((o) => o.text)).toEqual([
      "Je legt normaliseren uit.",
      "Je tekent een ERD.",
    ]);
    expect(loose.improvements?.map((i) => i.text)).toEqual(["Meer oefenen.", "Check korter."]);
    const course = valid(r.course);
    expect(course.blocks ?? []).toEqual([]);
    expect(course.activities.map((a) => a.id)).toEqual(alignedCourse().activities.map((a) => a.id));
    expect(course.improvements ?? []).toEqual([]);
    // The course keeps its outcomes: other cards may use them.
    expect(course.outcomes).toHaveLength(3);
    expect(r.cardIds).toEqual(["w-act", "w-test"]);
  });

  it("takes a lesson without a block out as a single lesson, a test as a single test", () => {
    const lesson = detachFromCourse(alignedCourse(), ACT1);
    if (!lesson.ok) throw new Error(lesson.error);
    expect(lesson.name).toBe("Les normaliseren");
    expect(valid(lesson.loose)).toMatchObject({ size: "lesson" });
    expect(lesson.loose.outcomes.map((o) => o.text)).toEqual(["Je legt normaliseren uit."]);
    const test = detachFromCourse(alignedCourse(), "test-1");
    if (!test.ok) throw new Error(test.error);
    expect(valid(test.loose)).toMatchObject({ size: "test" });
    expect(test.loose.assessments[0]?.weight).toBeUndefined();
  });

  it("refuses an unknown card and a design that is no course", () => {
    expect(detachFromCourse(alignedCourse(), "nope")).toEqual({ ok: false, error: "not-found" });
    expect(detachFromCourse(workshop(), "w-act")).toEqual({ ok: false, error: "not-course" });
  });
});
