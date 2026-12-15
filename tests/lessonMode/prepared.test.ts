import { describe, expect, it } from "vitest";
import { CourseDataSchema } from "~/lib/courses/schema";
import type { CourseData } from "~/lib/courses/types";
import { PREPARED_MAX } from "~/lib/lessonMode/live";
import { preparedOf, withPrepared } from "~/lib/lessonMode/prepared";
import { runFromLesson, runReducer } from "~/lib/lessonMode/run";

// Statements prepared before the lesson belong to the lesson's design: every time it is given,
// for every group, they are there again. One added during the lesson is for that time only.
const methods = [
  {
    methodId: "retrieval-quiz",
    minutes: 10,
    prompts: [{ text: "Een sleutel is uniek." }, { text: "Klopt dit?", choices: ["Ja", "Nee"] }],
  },
  { methodId: "lecture", minutes: 20 },
  { methodId: "exit-ticket", minutes: 5, prompts: [{ text: "Ik kan normaliseren." }] },
];

describe("a lesson's prepared statements", () => {
  it("are in every new run, in their phase, with their own answers", () => {
    const run = runFromLesson({ methods }, 45, "batch 2");
    expect(run.live.prompts).toEqual([
      { id: 1, phase: 0, text: "Een sleutel is uniek." },
      { id: 2, phase: 0, text: "Klopt dit?", choices: ["Ja", "Nee"] },
      { id: 3, phase: 2, text: "Ik kan normaliseren." },
    ]);
    expect(run.live.next).toBe(4);
    // One added during the lesson comes after them.
    const r = runReducer(runReducer(run, { type: "start" }), {
      type: "prompt",
      phase: 1,
      text: "Nog een",
    });
    expect(r.live.prompts.at(-1)).toEqual({ id: 4, phase: 1, text: "Nog een" });
  });

  it("are read back from a run per method, without what the class did", () => {
    let r = runFromLesson({ methods });
    r = runReducer(r, { type: "drop", id: 1 });
    r = runReducer(r, { type: "prompt", phase: 1, text: "Wat is 3NF?" });
    r = runReducer(r, { type: "read", id: 2, round: 1, value: "red" });
    expect(preparedOf(r)).toEqual([
      { methodId: "retrieval-quiz", prompts: [{ text: "Klopt dit?", choices: ["Ja", "Nee"] }] },
      { methodId: "lecture", prompts: [{ text: "Wat is 3NF?" }] },
      { methodId: "exit-ticket", prompts: [{ text: "Ik kan normaliseren." }] },
    ]);
  });

  const data = (): CourseData => ({
    outcomes: [],
    assessments: [],
    activities: [
      { id: "l1", title: "Normaliseren", kind: "lesson", outcomeIds: [], methods },
      { id: "l2", title: "Andere les", kind: "lesson", outcomeIds: [] },
    ],
  });

  it("are set on the lesson's methods, and an empty list takes them away", () => {
    const next = withPrepared(data(), "l1", [
      { methodId: "retrieval-quiz", prompts: [] },
      { methodId: "lecture", prompts: [{ text: "Wat is 3NF?" }] },
      { methodId: "exit-ticket", prompts: [{ text: "Ik kan normaliseren." }] },
    ]);
    const lesson = next?.activities[0];
    expect(lesson?.methods?.[0]).toEqual({ methodId: "retrieval-quiz", minutes: 10 });
    expect(lesson?.methods?.[1]?.prompts).toEqual([{ text: "Wat is 3NF?" }]);
    expect(lesson?.methods?.[1]?.minutes).toBe(20);
    expect(CourseDataSchema.safeParse(next).success).toBe(true);
  });

  it("are refused for another lesson's methods, an unknown lesson or other methods", () => {
    const list = [{ methodId: "lecture", prompts: [{ text: "x" }] }];
    expect(withPrepared(data(), "l2", list)).toBeNull();
    expect(withPrepared(data(), "nope", list)).toBeNull();
    expect(withPrepared(data(), "l1", [{ methodId: "debate", prompts: [] }])).toBeNull();
  });

  it("are checked with the course: not too long, not too many", () => {
    const too = (prompts: unknown[]) => {
      const d = data();
      const lesson = d.activities[0]!;
      return CourseDataSchema.safeParse({
        ...d,
        activities: [{ ...lesson, methods: [{ methodId: "lecture", prompts }] }],
      }).success;
    };
    expect(too([{ text: "x".repeat(300) }])).toBe(true);
    expect(too([{ text: "x".repeat(301) }])).toBe(false);
    expect(too([{ text: "Ja?", choices: ["Ja"] }])).toBe(false);
    expect(too(Array.from({ length: PREPARED_MAX + 1 }, () => ({ text: "x" })))).toBe(false);
  });
});
