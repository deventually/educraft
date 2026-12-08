import { describe, expect, it } from "vitest";
import { emptyLive, liveReducer } from "~/lib/lessonMode/live";
import { LessonLookSchema, lookOf } from "~/lib/lessonMode/look";
import { historyOf } from "~/lib/lessonMode/history";
import { runFromLesson, runReducer } from "~/lib/lessonMode/run";

// Seams: the class's totals kept with a statement during the run, what goes with the lesson
// (`lookOf`), and which earlier times the teacher page shows for a label (`historyOf`).
const counts = (green: number, mixed: number, red: number) => ({ green, mixed, red });
const asked = () =>
  liveReducer(emptyLive(), { type: "prompt", phase: 0, text: "Een sleutel is uniek." });

describe("votes with a statement", () => {
  it("keeps the latest totals per round", () => {
    let s = asked();
    s = liveReducer(s, { type: "votes", id: 1, round: 1, counts: counts(1, 0, 0) });
    s = liveReducer(s, { type: "votes", id: 1, round: 1, counts: counts(3, 1, 0) });
    s = liveReducer(s, { type: "votes", id: 1, round: 2, counts: counts(4, 0, 0) });
    expect(s.prompts[0]?.votes).toEqual({ first: counts(3, 1, 0), again: counts(4, 0, 0) });
  });

  it("goes with the lesson, also without a reading of the teacher", () => {
    let run = runReducer(runFromLesson({ methods: [{ methodId: "lecture", minutes: 20 }] }), {
      type: "start",
    });
    run = runReducer(run, { type: "prompt", phase: 0, text: "Gestemd" });
    run = runReducer(run, { type: "prompt", phase: 0, text: "Niet gebruikt" });
    run = runReducer(run, { type: "votes", id: 1, round: 1, counts: counts(2, 2, 6) });
    const look = lookOf(run);
    expect(look.statements).toEqual([{ text: "Gestemd", votes: { first: counts(2, 2, 6) } }]);
    expect(LessonLookSchema.safeParse(look).success).toBe(true);
  });
});

describe("historyOf", () => {
  const look = (label?: string) => ({
    phases: [],
    minutes: 0,
    notes: [],
    statements: [],
    ...(label ? { label } : {}),
  });
  const runs = [
    { look: look("batch 2"), createdAt: new Date("2026-12-07") },
    { look: look("batch 1"), createdAt: new Date("2026-12-06") },
    { look: look(), createdAt: new Date("2026-12-05") },
    { look: look("batch 2"), createdAt: new Date("2026-12-04") },
  ];

  it("shows the last time of this label, and the latest of each other group", () => {
    const h = historyOf(runs, "batch 1");
    expect(h.last?.at).toBe("2026-12-06T00:00:00.000Z");
    expect(h.others.map((o) => [o.label, o.at.slice(0, 10)])).toEqual([
      ["batch 2", "2026-12-07"],
      [null, "2026-12-05"],
    ]);
  });

  it("without a label, shows the last time without one", () => {
    expect(historyOf(runs, null).last?.at.slice(0, 10)).toBe("2026-12-05");
  });

  it("has no last time for a new label, but still the other groups", () => {
    const h = historyOf(runs, "batch 3");
    expect(h.last).toBeNull();
    expect(h.others).toHaveLength(3);
  });
});
