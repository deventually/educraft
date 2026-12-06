import { describe, expect, it } from "vitest";
import { copyCardTo, NEW_OUTCOME } from "~/lib/courses/cards";
import { copiesByCard, originOf } from "~/lib/courses/origin";
import { placeInCourse } from "~/lib/courses/place";
import { CourseDataSchema } from "~/lib/courses/schema";
import type { CourseData } from "~/lib/courses/types";
import { ACT2, alignedCourse, LO1, LO2 } from "./fixtures";

const valid = (d: CourseData) => CourseDataSchema.parse(d);
const empty = (size: CourseData["size"]): CourseData => ({
  size,
  outcomes: [],
  activities: [],
  assessments: [],
});

const ORIGIN = { designId: "src", name: "Databases", at: "2026-12-06" };

describe("originOf: where a copied card comes from", () => {
  it("names the design and the card, dated today", () => {
    expect(
      originOf({ id: "src", name: "Databases" }, "act-2", new Date("2026-12-06T10:00:00Z")),
    ).toEqual({
      designId: "src",
      cardId: "act-2",
      name: "Databases",
      at: "2026-12-06",
    });
  });
});

describe("a copy remembers its origin (deel 7)", () => {
  it("copyCardTo marks the copy with the origin it is given", () => {
    const r = copyCardTo(
      alignedCourse(),
      ACT2,
      empty("workshop"),
      { [LO1]: NEW_OUTCOME },
      {
        ...ORIGIN,
        cardId: ACT2,
      },
    );
    if (!r.ok) throw new Error(r.error);
    expect(valid(r.data).activities[0]?.copiedFrom).toEqual({ ...ORIGIN, cardId: ACT2 });
  });

  it("placeInCourse marks each copied card with its own card id, a move keeps none", () => {
    const lesson: CourseData = {
      size: "lesson",
      outcomes: [{ id: "l-lo", text: "Je legt normaliseren uit." }],
      activities: [{ id: "l-act", title: "Losse les", kind: "lesson", outcomeIds: ["l-lo"] }],
      assessments: [],
    };
    const origin = { designId: "les", name: "Losse les", at: "2026-12-06" };
    const copy = placeInCourse(
      { name: "Losse les", data: lesson },
      alignedCourse(),
      { "l-lo": LO2 },
      {
        mode: "copy",
        origin,
      },
    );
    if (!copy.ok) throw new Error(copy.error);
    const placed = copy.data.activities.find((a) => a.title === "Losse les");
    expect(placed?.copiedFrom).toEqual({ ...origin, cardId: "l-act" });
    const move = placeInCourse(
      { name: "Losse les", data: lesson },
      alignedCourse(),
      { "l-lo": LO2 },
      {
        mode: "move",
        origin,
      },
    );
    if (!move.ok) throw new Error(move.error);
    expect(move.data.activities.find((a) => a.id === "l-act")).not.toHaveProperty("copiedFrom");
  });
});

describe("copiesByCard: where the cards of a design were copied to", () => {
  it("lists per card the designs that hold a copy, once each, by name", () => {
    const course = alignedCourse();
    course.activities[0]!.copiedFrom = {
      designId: "les",
      cardId: "l-act",
      name: "Losse les",
      at: "2026-12-06",
    };
    course.activities[1]!.copiedFrom = {
      designId: "les",
      cardId: "l-act",
      name: "Losse les",
      at: "2026-12-06",
    };
    const other = empty("workshop");
    other.activities = [
      {
        id: "x",
        title: "X",
        kind: "lesson",
        outcomeIds: [],
        copiedFrom: { designId: "les", cardId: "l-act", name: "Losse les", at: "2026-12-07" },
      },
    ];
    const unrelated = alignedCourse();
    expect(
      copiesByCard("les", [
        { id: "k1", name: "Databases", data: course },
        { id: "k2", name: "Workshop SQL", data: other },
        { id: "k3", name: "Iets anders", data: unrelated },
        { id: "les", name: "Losse les", data: empty("lesson") },
      ]),
    ).toEqual({
      "l-act": [
        { id: "k1", name: "Databases" },
        { id: "k2", name: "Workshop SQL" },
      ],
    });
  });
});
