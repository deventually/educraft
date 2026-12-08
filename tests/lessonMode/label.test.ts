import { describe, expect, it } from "vitest";
import { lookOf } from "~/lib/lessonMode/look";
import { LABEL_MAX, readLabel } from "~/lib/lessonMode/label";
import { parseRun, runFromLesson, runReducer } from "~/lib/lessonMode/run";
import { runKey } from "~/components/lessonMode/useLessonRun";

// Seam: the label of one time a lesson is given ("batch 1"), from the address to the run,
// the browser key and what is kept with the lesson. No group to manage: just text.
const lesson = { methods: [{ methodId: "lecture", minutes: 20 }] };

describe("a run's label", () => {
  it("is read from what the teacher typed: trimmed, one space, capped, empty is none", () => {
    expect(readLabel("  batch   1 ")).toBe("batch 1");
    expect(readLabel("x".repeat(90))).toHaveLength(LABEL_MAX);
    expect(readLabel("   ")).toBeNull();
    expect(readLabel(null)).toBeNull();
  });

  it("gives each label its own run in this browser, and none keeps the old key", () => {
    expect(runKey("c1", "l1")).toBe("limeonit:lesson:c1:l1");
    expect(runKey("c1", "l1", null)).toBe("limeonit:lesson:c1:l1");
    expect(runKey("c1", "l1", "batch 1")).toBe("limeonit:lesson:c1:l1:batch%201");
    expect(runKey("c1", "l1", "batch 2")).not.toBe(runKey("c1", "l1", "batch 1"));
  });

  it("goes with the run and is kept with the lesson", () => {
    const run = runReducer(runFromLesson(lesson, undefined, "batch 1"), { type: "start" });
    expect(run.label).toBe("batch 1");
    expect(lookOf(run).label).toBe("batch 1");
    expect(lookOf(runFromLesson(lesson)).label).toBeUndefined();
  });

  it("comes back with a saved run, as the address says", () => {
    const fresh = runFromLesson(lesson, undefined, "batch 2");
    const saved = JSON.parse(JSON.stringify({ ...fresh, stage: "running" }));
    expect(parseRun(saved, fresh)?.label).toBe("batch 2");
  });
});
