import { describe, expect, it } from "vitest";
import { checkAlignment } from "~/lib/courses/alignment";
import { canDesignAssessments } from "~/lib/courses/designAssessments";
import { canDesignLessons } from "~/lib/courses/designLessons";
import { courseProgress } from "~/lib/courses/progress";
import type { CourseData, CourseSize } from "~/lib/courses/types";
import { nextDesignStep } from "~/lib/courses/wizard";
import { alignedCourse, LO1, LO2 } from "./fixtures";

/**
 * A workshop, a single lesson and a single test are designs too (design routes, step 6), but
 * the checks, the progress and the AI's course steps only ask of each what it needs.
 */

const as = (size: CourseSize, d: CourseData = alignedCourse()): CourseData => ({ ...d, size });
const lessonOnly = (size: CourseSize) => as(size, { ...alignedCourse(), assessments: [] });
const testsOnly = (size: CourseSize) => as(size, { ...alignedCourse(), activities: [] });
const codes = (d: CourseData) => checkAlignment(d).map((f) => f.code);
const steps = (d: CourseData) => courseProgress(d, checkAlignment(d)).steps.map((s) => s.id);

describe("the check per form", () => {
  it("does not ask a single lesson or a workshop to test its outcomes", () => {
    expect(codes(lessonOnly("lesson"))).toEqual([]);
    expect(codes(lessonOnly("workshop"))).toEqual([]);
    expect(codes(lessonOnly("course"))).toEqual(["outcome-not-assessed", "outcome-not-assessed"]);
  });

  it("does not ask a single test to teach its outcomes", () => {
    expect(codes(testsOnly("test"))).toEqual([]);
    expect(codes(testsOnly("course"))).toEqual(["outcome-not-taught", "outcome-not-taught"]);
  });

  it("asks a single test to test every outcome, formative or summative", () => {
    const d = testsOnly("test");
    d.assessments = d.assessments.filter((a) => a.kind === "formative");
    expect(checkAlignment(d)).toEqual([
      { code: "outcome-not-assessed", severity: "warning", outcomeId: LO1 },
    ]);
    d.assessments = [];
    expect(codes(d)).toEqual(["outcome-not-assessed", "outcome-not-assessed"]);
  });

  it("still asks a single lesson and a workshop to teach every outcome", () => {
    for (const size of ["lesson", "workshop"] as const) {
      const d = lessonOnly(size);
      d.activities = d.activities.filter((a) => a.outcomeIds.includes(LO2));
      expect(checkAlignment(d)).toEqual([
        { code: "outcome-not-taught", severity: "warning", outcomeId: LO1 },
      ]);
    }
  });

  it("weighs tests against 100% only in a course", () => {
    const d = alignedCourse();
    d.assessments[1]!.weight = 60;
    expect(codes(d)).toContain("weights-not-100");
    expect(codes(as("test", d))).not.toContain("weights-not-100");
    expect(codes(as("workshop", d))).not.toContain("weights-not-100");
  });
});

describe("the progress per form", () => {
  it("walks all six steps for a course", () => {
    expect(steps(alignedCourse())).toEqual([
      "details",
      "outcomes",
      "assessments",
      "lessons",
      "weeks",
      "check",
    ]);
  });

  it("walks only the steps a form has", () => {
    expect(steps(as("workshop"))).toEqual(["outcomes", "lessons", "check"]);
    expect(steps(as("lesson"))).toEqual(["outcomes", "lessons", "check"]);
    expect(steps(as("test"))).toEqual(["outcomes", "assessments", "check"]);
  });

  it("completes a single lesson, a workshop and a single test without weeks, EC or a summative test", () => {
    const lesson = lessonOnly("lesson");
    for (const a of lesson.activities) delete a.week;
    const test = testsOnly("test");
    test.assessments = test.assessments.map((a) => ({ ...a, kind: "formative" as const }));
    test.assessments[0]!.coverage.push({ outcomeId: LO1 });
    for (const d of [lesson, lessonOnly("workshop"), test]) {
      const p = courseProgress(d, checkAlignment(d));
      expect(p.next).toBeNull();
      expect(p.complete).toBe(p.total);
    }
  });
});

describe("the AI's course steps per form", () => {
  const withOutcomes = (size: CourseSize) =>
    as(size, { ...alignedCourse(), activities: [], assessments: [] });

  it("proposes a test programme and a lesson series over weeks only for a course", () => {
    expect(nextDesignStep(withOutcomes("course"))).toBe("design-assessments");
    expect(canDesignLessons(testsOnly("course"))).toBe(true);
    for (const size of ["workshop", "lesson", "test"] as const) {
      expect(canDesignAssessments(withOutcomes(size))).toBe(false);
      expect(canDesignLessons(testsOnly(size))).toBe(false);
      expect(nextDesignStep(withOutcomes(size))).toBeNull();
    }
  });
});
