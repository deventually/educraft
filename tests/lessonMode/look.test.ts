import { describe, expect, it } from "vitest";
import { followUps, LessonLookSchema, lookOf } from "~/lib/lessonMode/look";
import { type LessonRun, runFromLesson, runReducer, type RunAction } from "~/lib/lessonMode/run";

const run = (...actions: RunAction[]): LessonRun =>
  actions.reduce(
    runReducer,
    runFromLesson(
      {
        methods: [
          { methodId: "retrieval-quiz", minutes: 10 },
          { methodId: "take-a-stand", minutes: 10 },
        ],
      },
      45,
    ),
  );

describe("lookOf", () => {
  it("keeps per phase the plan and the minutes used, the notes and what the teacher saw", () => {
    const r = run(
      { type: "start" },
      { type: "tick", seconds: 13 * 60 },
      { type: "note", text: "Ging te snel" },
      { type: "next" },
      { type: "prompt", phase: 1, text: "Een sleutel is uniek." },
      { type: "prompt", phase: 1, text: "Nog niet gebruikt." },
      { type: "read", id: 1, round: 1, value: "red" },
      { type: "read", id: 1, round: 2, value: "red" },
      { type: "end" },
    );
    expect(lookOf(r)).toEqual({
      phases: [
        { methodId: "retrieval-quiz", plan: 10, used: 13 },
        { methodId: "take-a-stand", plan: 10, used: 0 },
      ],
      minutes: 13,
      limit: 45,
      notes: ["Ging te snel"],
      statements: [{ text: "Een sleutel is uniek.", first: "red", again: "red" }],
    });
    expect(LessonLookSchema.safeParse(lookOf(r)).success).toBe(true);
  });
});

describe("followUps", () => {
  it("names the statements that stayed red and the phases that ran three minutes or more over", () => {
    const look = {
      phases: [
        { methodId: "retrieval-quiz", plan: 10, used: 13 },
        { methodId: "lecture", plan: 20, used: 22 },
      ],
      minutes: 35,
      notes: [],
      statements: [
        { text: "A", first: "red" as const },
        { text: "B", first: "red" as const, again: "mixed" as const },
        { text: "C", first: "mixed" as const, again: "red" as const },
      ],
    };
    expect(followUps(look)).toEqual({
      red: ["A", "C"],
      over: [{ methodId: "retrieval-quiz", by: 3 }],
    });
  });
});

describe("LessonLookSchema", () => {
  it("refuses what is too long or not a look", () => {
    const base = { phases: [], minutes: 0, notes: [], statements: [] };
    expect(LessonLookSchema.safeParse(base).success).toBe(true);
    expect(LessonLookSchema.safeParse({ ...base, notes: ["x".repeat(301)] }).success).toBe(false);
    expect(LessonLookSchema.safeParse({ ...base, minutes: -1 }).success).toBe(false);
    expect(LessonLookSchema.safeParse({ ...base, extra: "x" }).success).toBe(false);
  });
});
