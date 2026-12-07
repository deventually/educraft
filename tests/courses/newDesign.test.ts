import { describe, expect, it } from "vitest";
import { isEmptyCourse } from "~/lib/courses/progress";
import { newDesignData } from "~/lib/courses/newDesign";
import { sizeShape } from "~/lib/courses/size";

const fd = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};

/** "Wat maak je?" first, then only the fields of that form (ontwerp per vorm, deel 2). */
describe("newDesignData: what a new design starts with", () => {
  it("starts a course empty, as before", () => {
    expect(newDesignData(fd({ size: "course", sessionMinutes: "90" }), "Databases 1")).toBe(
      undefined,
    );
    expect(newDesignData(fd({}), "Databases 1")).toBe(undefined);
  });

  it("gives a workshop its length, group and delivery, and nothing else", () => {
    expect(
      newDesignData(
        fd({
          size: "workshop",
          sessionMinutes: "120",
          groupSize: "20",
          deliveryMode: "hybrid",
          testKind: "summative",
        }),
        "Klantgesprek",
      ),
    ).toEqual({
      size: "workshop",
      schedule: { sessionMinutes: 120, groupSize: 20, deliveryMode: "hybrid" },
      outcomes: [],
      activities: [],
      assessments: [],
    });
  });

  it("gives a single lesson its one lesson card, named after the design, with its place", () => {
    const d = newDesignData(
      fd({ size: "lesson", sessionMinutes: "90", groupSize: "28", place: "on-site" }),
      "Normaliseren",
    );
    expect(d).toMatchObject({
      size: "lesson",
      schedule: { sessionMinutes: 90, groupSize: 28 },
      activities: [{ title: "Normaliseren", kind: "lesson", outcomeIds: [], place: "on-site" }],
      assessments: [],
    });
    expect(d?.activities[0]?.id).toMatch(/.+/);
  });

  // Ontwerpen vanuit werkvormen: the one lesson can start with a method of the fixed list.
  it("starts a single lesson with the method chosen, with its learning strategies", () => {
    const d = newDesignData(fd({ size: "lesson", method: "role-play" }), "Klantgesprek");
    expect(d?.activities[0]?.methods).toEqual([
      { methodId: "role-play", strategies: ["concrete-examples"] },
    ]);
    expect(
      newDesignData(fd({ size: "lesson", method: "" }), "Les")?.activities[0],
    ).not.toHaveProperty("methods");
    // Still empty, so the design start (outcomes and goals proposed) is offered.
    expect(isEmptyCourse(d!)).toBe(true);
    expect(newDesignData(fd({ size: "lesson", method: "made-up" }), "Les")).toBe(null);
    expect(newDesignData(fd({ size: "workshop", method: "role-play" }), "W")?.activities).toEqual(
      [],
    );
  });

  it("gives a single test its one test card, formative or summative", () => {
    const d = newDesignData(fd({ size: "test", testKind: "summative" }), "Eindopdracht");
    expect(d).toMatchObject({
      size: "test",
      activities: [],
      assessments: [{ title: "Eindopdracht", kind: "summative", coverage: [] }],
    });
    expect(d?.schedule).toBeUndefined();
    // A test always has a kind: summative unless the teacher says formative.
    expect(newDesignData(fd({ size: "test" }), "Toets")?.assessments[0]?.kind).toBe("summative");
  });

  it("leaves out what was not filled in", () => {
    expect(newDesignData(fd({ size: "workshop", sessionMinutes: "" }), "W")).toEqual({
      size: "workshop",
      outcomes: [],
      activities: [],
      assessments: [],
    });
    expect(newDesignData(fd({ size: "lesson" }), "L")?.activities[0]).not.toHaveProperty("place");
  });

  it("refuses an unknown form or a value out of range", () => {
    expect(newDesignData(fd({ size: "semester" }), "x")).toBeNull();
    expect(newDesignData(fd({ size: "lesson", sessionMinutes: "5" }), "x")).toBeNull();
    expect(newDesignData(fd({ size: "lesson", place: "moon" }), "x")).toBeNull();
    expect(newDesignData(fd({ size: "test", testKind: "final" }), "x")).toBeNull();
    expect(newDesignData(fd({ size: "workshop", deliveryMode: "post" }), "x")).toBeNull();
  });

  it("ignores the fields of another form, even when they would be refused there", () => {
    expect(newDesignData(fd({ size: "workshop", place: "moon", testKind: "final" }), "W")).toEqual({
      size: "workshop",
      outcomes: [],
      activities: [],
      assessments: [],
    });
    const lesson = newDesignData(fd({ size: "lesson", deliveryMode: "hybrid" }), "L");
    expect(lesson?.schedule).toBeUndefined();
    expect(
      newDesignData(fd({ size: "test", sessionMinutes: "5", groupSize: "x" }), "T"),
    ).not.toBeNull();
  });

  it("asks each form only its own fields, as data in the shape", () => {
    expect(sizeShape("course").asks).toEqual([]);
    expect(sizeShape("workshop").asks).toEqual(["sessionMinutes", "groupSize", "deliveryMode"]);
    expect(sizeShape("lesson").asks).toEqual(["sessionMinutes", "groupSize", "place", "method"]);
    expect(sizeShape("test").asks).toEqual(["testKind"]);
  });

  it("still counts as empty with only its one card, so the design start is offered", () => {
    for (const size of ["lesson", "test"] as const) {
      const d = newDesignData(fd({ size }), "Eén")!;
      expect(sizeShape(size).single).toBe(true);
      expect(isEmptyCourse(d)).toBe(true);
      expect(
        isEmptyCourse({
          ...d,
          activities: [...d.activities, ...d.activities],
          assessments: [...d.assessments, ...d.assessments],
        }),
      ).toBe(false);
    }
    expect(sizeShape("workshop").single).toBe(false);
    expect(sizeShape("course").single).toBe(false);
  });
});
