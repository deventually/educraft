import { describe, expect, it } from "vitest";
import { emptyLive, LiveSchema, liveReducer } from "~/lib/lessonMode/live";
import { LessonLookSchema, lookOf } from "~/lib/lessonMode/look";
import { runFromLesson, runReducer, screenOf } from "~/lib/lessonMode/run";

// Seam: a statement with the teacher's own answers, through the run, the screen and the look.
describe("a statement with own answers", () => {
  it("keeps its answers, and the colours stay the default", () => {
    let s = liveReducer(emptyLive(), {
      type: "prompt",
      phase: 0,
      text: "Klopt dit?",
      choices: ["Ja", "Nee"],
    });
    s = liveReducer(s, { type: "prompt", phase: 0, text: "Snap je het?" });
    expect(s.prompts[0]?.choices).toEqual(["Ja", "Nee"]);
    expect(s.prompts[1]).not.toHaveProperty("choices");
    expect(LiveSchema.safeParse(s).success).toBe(true);
  });

  it("goes to the presenter screen with its answers", () => {
    let r = runReducer(runFromLesson({ methods: [{ methodId: "lecture", minutes: 20 }] }), {
      type: "start",
    });
    r = runReducer(r, { type: "prompt", phase: 0, text: "Klopt dit?", choices: ["Ja", "Nee"] });
    r = runReducer(r, { type: "show", id: 1 });
    expect(screenOf(r)).toMatchObject({ prompt: "Klopt dit?", choices: ["Ja", "Nee"] });
  });

  it("keeps the class's totals per answer with the lesson", () => {
    let r = runReducer(runFromLesson({ methods: [{ methodId: "lecture", minutes: 20 }] }), {
      type: "start",
    });
    r = runReducer(r, { type: "prompt", phase: 0, text: "Klopt dit?", choices: ["Ja", "Nee"] });
    r = runReducer(r, { type: "tally", id: 1, tally: [7, 3] });
    const look = lookOf(r);
    expect(look.statements).toEqual([
      { text: "Klopt dit?", choices: ["Ja", "Nee"], tally: [7, 3] },
    ]);
    expect(LessonLookSchema.safeParse(look).success).toBe(true);
  });
});
