import { describe, expect, it } from "vitest";
import {
  type LessonRun,
  endsAt,
  leftOf,
  overBy,
  parseRun,
  runFromLesson,
  runReducer,
  screenOf,
} from "~/lib/lessonMode/run";
import type { Activity } from "~/lib/courses/types";

const lesson: Activity = {
  id: "a1",
  title: "Normaliseren",
  kind: "lesson",
  outcomeIds: [],
  methods: [
    { methodId: "retrieval-quiz", minutes: 10, note: "de ERD's van vorige week" },
    { methodId: "lecture", minutes: 20 },
    { methodId: "exit-ticket" },
  ],
};

const started = (): LessonRun => runReducer(runFromLesson(lesson, 45), { type: "start" });
const play = (r: LessonRun, ...actions: Parameters<typeof runReducer>[1][]) =>
  actions.reduce(runReducer, r);

describe("runFromLesson", () => {
  it("makes one phase per method, in order, with its planned minutes", () => {
    const r = runFromLesson(lesson, 45);
    expect(r.phases.map((p) => [p.methodId, p.plan])).toEqual([
      ["retrieval-quiz", 10],
      ["lecture", 20],
      ["exit-ticket", 15],
    ]);
    expect(r).toMatchObject({ stage: "ready", current: 0, running: false, elapsed: 0, limit: 45 });
  });

  it("keeps the note of a method for the screen", () => {
    expect(runFromLesson(lesson).phases[0]?.note).toBe("de ERD's van vorige week");
  });

  it("splits what is left of the lesson over the methods without minutes", () => {
    const two: Activity = { ...lesson, methods: [...lesson.methods!, { methodId: "lecture" }] };
    expect(runFromLesson(two, 50).phases.map((p) => p.plan)).toEqual([10, 20, 10, 10]);
    expect(runFromLesson(lesson, 32).phases[2]?.plan).toBe(5);
  });

  it("gives a method without minutes five, and a lesson without a length none", () => {
    const r = runFromLesson(lesson);
    expect(r.phases[2]?.plan).toBe(5);
    expect(r.limit).toBeUndefined();
  });
});

describe("runReducer", () => {
  it("counts time only while the lesson runs", () => {
    let r = runReducer(runFromLesson(lesson), { type: "tick", seconds: 30 });
    expect(r.elapsed).toBe(0);
    r = play(
      started(),
      { type: "tick", seconds: 30 },
      { type: "pause" },
      { type: "tick", seconds: 30 },
    );
    expect(r.elapsed).toBe(30);
    expect(r.phases[0]?.used).toBe(30);
    expect(r.running).toBe(false);
  });

  it("moves to the next phase and keeps what the earlier one used", () => {
    const r = play(started(), { type: "tick", seconds: 90 }, { type: "next" });
    expect(r.current).toBe(1);
    expect(r.phases[0]?.used).toBe(90);
    expect(play(r, { type: "tick", seconds: 5 }).phases[1]?.used).toBe(5);
  });

  it("does not go past the last phase, and jumps to any phase", () => {
    const r = play(started(), { type: "go", index: 2 }, { type: "next" });
    expect(r.current).toBe(2);
    expect(play(r, { type: "go", index: 9 }).current).toBe(2);
    expect(play(r, { type: "go", index: 0 }).current).toBe(0);
  });

  it("adds minutes to the current phase only", () => {
    const r = play(started(), { type: "addMinutes", minutes: 2 });
    expect(r.phases.map((p) => p.plan)).toEqual([12, 20, 15]);
  });

  it("keeps a note with the time and phase, and ignores an empty one", () => {
    const r = play(
      started(),
      { type: "tick", seconds: 125 },
      { type: "note", text: "  Ging te snel  " },
      { type: "note", text: "   " },
    );
    expect(r.notes).toEqual([{ id: 1, at: 125, phase: 0, text: "Ging te snel" }]);
  });

  it("caps a note's length", () => {
    const r = play(started(), { type: "note", text: "x".repeat(900) });
    expect(r.notes[0]?.text).toHaveLength(300);
  });

  it("blanks the screen and shows it again", () => {
    const r = play(started(), { type: "blank" });
    expect(r.blank).toBe(true);
    expect(play(r, { type: "blank" }).blank).toBe(false);
  });

  it("ends the lesson: the clock stops and the screen is cleared", () => {
    const r = play(started(), { type: "blank" }, { type: "end" }, { type: "tick", seconds: 60 });
    expect(r).toMatchObject({ stage: "done", running: false, blank: false, elapsed: 0 });
  });

  it("goes back into a lesson that was ended, paused", () => {
    const r = play(started(), { type: "end" }, { type: "resume" });
    expect(r).toMatchObject({ stage: "running", running: false });
  });
});

describe("time", () => {
  it("shows the time left in the phase, negative when it runs over", () => {
    const r = play(started(), { type: "tick", seconds: 660 });
    expect(leftOf(r.phases[0]!)).toBe(-60);
    expect(leftOf(r.phases[1]!)).toBe(1200);
  });

  it("expects the end from what is used and what is still planned", () => {
    const r = play(started(), { type: "tick", seconds: 300 });
    // 5 min used, 5 left of the quiz, then 20 + 15.
    expect(endsAt(r)).toBe(45 * 60);
    expect(endsAt(play(r, { type: "tick", seconds: 600 }))).toBe(50 * 60);
  });

  it("says by how much the lesson runs over its length, never below zero", () => {
    const r = play(started(), { type: "tick", seconds: 300 });
    expect(overBy(r)).toBe(0);
    expect(overBy(play(r, { type: "addMinutes", minutes: 5 }))).toBe(5 * 60);
    expect(overBy(runFromLesson(lesson))).toBe(0);
  });
});

describe("screenOf", () => {
  it("gives the presenter screen only what students may see", () => {
    const r = play(
      started(),
      { type: "tick", seconds: 60 },
      { type: "note", text: "Jan let niet op" },
    );
    const s = screenOf(r);
    expect(s).toEqual({
      current: 0,
      left: 540,
      running: true,
      blank: false,
      done: false,
      prompt: null,
      choices: null,
      words: null,
      clock: true,
    });
    expect(JSON.stringify(s)).not.toContain("Jan");
  });
});

describe("parseRun", () => {
  it("takes back a saved run of the same lesson", () => {
    const r = play(started(), { type: "tick", seconds: 42 }, { type: "note", text: "Werkte goed" });
    expect(parseRun(JSON.parse(JSON.stringify(r)), runFromLesson(lesson, 45))).toEqual(r);
  });

  it("drops a run whose methods changed since, or that is not a run", () => {
    const other: Activity = { ...lesson, methods: [{ methodId: "lecture", minutes: 20 }] };
    const saved = JSON.parse(JSON.stringify(started()));
    expect(parseRun(saved, runFromLesson(other))).toBeNull();
    expect(parseRun({ stage: "running" }, runFromLesson(lesson))).toBeNull();
    expect(parseRun("x", runFromLesson(lesson))).toBeNull();
  });
});

describe("statements on the screen", () => {
  it("show the statement of this phase, and not one of another phase", () => {
    let r = play(
      started(),
      { type: "prompt", phase: 0, text: "Een sleutel is uniek." },
      { type: "show", id: 1 },
    );
    expect(screenOf(r).prompt).toBe("Een sleutel is uniek.");
    r = play(r, { type: "next" });
    expect(screenOf(r).prompt).toBeNull();
  });

  it("are kept with the run, and an older run without them still comes back", () => {
    const r = play(started(), { type: "prompt", phase: 1, text: "B" });
    const back = parseRun(JSON.parse(JSON.stringify(r)), runFromLesson(lesson, 45));
    expect(back?.live.prompts).toEqual([{ id: 1, phase: 1, text: "B" }]);
    const { live: _, ...old } = started();
    expect(parseRun(JSON.parse(JSON.stringify(old)), runFromLesson(lesson, 45))?.live).toEqual({
      prompts: [],
      shown: null,
      next: 1,
    });
  });
});

describe("the clock on the screen", () => {
  it("is on, and the teacher takes it off the screen and puts it back", () => {
    const r = started();
    expect(screenOf(r).clock).toBe(true);
    const off = play(r, { type: "screenClock" });
    expect(screenOf(off).clock).toBe(false);
    expect(off.phases[0]?.plan).toBe(10);
    expect(screenOf(play(off, { type: "screenClock" })).clock).toBe(true);
  });

  it("stays off after a reload, and an older run comes back with the clock on", () => {
    const off = play(started(), { type: "screenClock" });
    expect(parseRun(JSON.parse(JSON.stringify(off)), runFromLesson(lesson, 45))?.screenClock).toBe(
      false,
    );
    const { screenClock: _, ...old } = started();
    expect(parseRun(JSON.parse(JSON.stringify(old)), runFromLesson(lesson, 45))?.screenClock).toBe(
      true,
    );
  });
});
