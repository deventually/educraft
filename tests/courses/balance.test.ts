import { describe, expect, it } from "vitest";
import { designBalance } from "~/lib/courses/balance";
import type { CourseData } from "~/lib/courses/types";
import { alignedCourse } from "./fixtures";

const withLessons = (activities: CourseData["activities"]): CourseData => ({
  ...alignedCourse(),
  activities,
});

// Seam: the meter "Leerstrategieën in je ontwerp" (step 4). Pure, counts, no AI.
describe("designBalance", () => {
  it("counts per strategy the lessons that use it, in the order of the six", () => {
    const b = designBalance(
      withLessons([
        {
          id: "a",
          title: "A",
          kind: "lesson",
          outcomeIds: [],
          methods: [
            { methodId: "retrieval-quiz", strategies: ["retrieval"] },
            { methodId: "exit-ticket", strategies: ["retrieval", "elaboration"] },
          ],
        },
        {
          id: "b",
          title: "B",
          kind: "lesson",
          outcomeIds: [],
          methods: [{ methodId: "concept-map", strategies: ["dual-coding", "elaboration"] }],
        },
        { id: "c", title: "C", kind: "lesson", outcomeIds: [] },
      ]),
    );
    expect(b.lessons).toBe(2);
    expect(b.strategies).toEqual([
      { id: "retrieval", lessons: 1 },
      { id: "spaced", lessons: 0 },
      { id: "interleaving", lessons: 0 },
      { id: "dual-coding", lessons: 1 },
      { id: "concrete-examples", lessons: 0 },
      { id: "elaboration", lessons: 2 },
    ]);
  });

  it("counts where the lessons take place, and those not said", () => {
    const b = designBalance(
      withLessons([
        { id: "a", title: "A", kind: "lesson", outcomeIds: [], place: "online" },
        { id: "b", title: "B", kind: "lesson", outcomeIds: [], place: "on-site" },
        { id: "c", title: "C", kind: "lesson", outcomeIds: [], place: "on-site" },
        { id: "d", title: "D", kind: "assignment", outcomeIds: [] },
      ]),
    );
    expect(b.places).toEqual({ online: 1, "on-site": 2, unsaid: 1 });
  });

  it("counts a blended lesson's preparation and follow-up as part of the lesson", () => {
    const d: CourseData = {
      outcomes: [],
      activities: [
        {
          id: "b1",
          title: "Flipped",
          kind: "lesson",
          outcomeIds: [],
          prepare: { methods: [{ methodId: "retrieval-quiz", strategies: ["retrieval"] }] },
          followUp: { methods: [{ methodId: "learning-log", strategies: ["elaboration"] }] },
        },
      ],
      assessments: [],
    };
    const b = designBalance(d);
    expect(b.lessons).toBe(1);
    expect(b.strategies.find((s) => s.id === "retrieval")?.lessons).toBe(1);
    expect(b.strategies.find((s) => s.id === "elaboration")?.lessons).toBe(1);
  });

  it("is empty for a course without lessons with methods", () => {
    expect(designBalance(alignedCourse()).lessons).toBe(0);
  });
});
