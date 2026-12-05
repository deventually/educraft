import { describe, expect, it } from "vitest";
import { courseToIcs } from "~/lib/calendar/ics";
import { courseWeekDates } from "~/lib/calendar/weeks";
import { checkAlignment, coverageMatrix } from "~/lib/courses/alignment";
import { designBalance } from "~/lib/courses/balance";
import { setCardActive } from "~/lib/courses/cards";
import { moduleGuideDoc } from "~/lib/courses/moduleGuide";
import { moduleHandbookDoc } from "~/lib/courses/moduleHandbook";
import { courseProgress } from "~/lib/courses/progress";
import type { CourseData } from "~/lib/courses/types";
import { teacherWeek } from "~/lib/week/teacherWeek";
import { ACT1, ACT2, alignedCourse, documentedCourse, LO2, QUIZ, TEST1 } from "./fixtures";

/**
 * A card that is not active stays on the board, grey, and counts nowhere else: not in the check,
 * the progress, the study load, "Deze week", the calendar or the module handbook (deel 5).
 */
const off = (d: CourseData, ...ids: string[]) =>
  ids.reduce((data, id) => setCardActive(data, id, false), d);

describe("An inactive card does not count", () => {
  it("in the check: an outcome taught or tested only there is open again", () => {
    expect(checkAlignment(alignedCourse())).toEqual([]);
    const codes = checkAlignment(off(alignedCourse(), ACT1, QUIZ)).map((f) => [
      f.code,
      f.outcomeId,
    ]);
    expect(codes).toContainEqual(["outcome-not-taught", LO2]);
    expect(codes.some(([, outcomeId]) => outcomeId === undefined)).toBe(false);
  });

  it("in the check, not even with its own problems", () => {
    const d = alignedCourse();
    d.activities[0]!.outcomeIds = [];
    expect(checkAlignment(d).some((f) => f.itemId === ACT1)).toBe(true);
    expect(checkAlignment(off(d, ACT1)).some((f) => f.itemId === ACT1)).toBe(false);
  });

  it("in the coverage matrix", () => {
    const columns = coverageMatrix(off(alignedCourse(), ACT2, TEST1)).columns.map((c) => c.id);
    expect(columns).toEqual([ACT1, QUIZ]);
  });

  it("in the study load: its hours leave the total", () => {
    const d: CourseData = { ...alignedCourse(), ec: 1 };
    d.activities[0]!.hours = 28;
    d.activities[1]!.hours = 100;
    expect(checkAlignment(d).map((f) => f.code)).toContain("study-load-exceeds-ec");
    expect(checkAlignment(off(d, ACT2)).map((f) => f.code)).not.toContain("study-load-exceeds-ec");
  });

  it("in the progress", () => {
    const d = { ...alignedCourse(), ec: 5 };
    const progress = (data: CourseData) => courseProgress(data, checkAlignment(data));
    expect(progress(d).complete).toBe(6);
    const lessonsOff = off(d, ACT1, ACT2);
    expect(progress(lessonsOff).steps.find((s) => s.id === "lessons")?.complete).toBe(false);
  });

  it("in the meter of learning strategies and places", () => {
    const d = alignedCourse();
    d.activities[0]!.place = "online";
    expect(designBalance(off(d, ACT1)).places.online).toBe(0);
  });

  it('in "Deze week"', () => {
    const d: CourseData = { ...alignedCourse(), startDate: "2026-11-02" };
    const week = (data: CourseData) =>
      teacherWeek({
        courses: [{ id: "c1", name: "Databases", data }],
        links: [],
        breakWeeks: [],
        today: "2026-11-02",
      }).courses[0];
    const titles = (data: CourseData) => {
      const w = week(data);
      return w?.status === "week" ? w.thisWeek.rows.map((r) => r.title) : [];
    };
    expect(titles(d)).toEqual(["Les normaliseren"]);
    expect(titles(off(d, ACT1))).toEqual([]);
  });

  it("in the calendar", () => {
    const d: CourseData = { ...alignedCourse(), startDate: "2026-11-02" };
    const ics = (data: CourseData) =>
      courseToIcs(
        { id: "c1", name: "Databases", data },
        courseWeekDates("2026-11-02", [], 60),
        "nl",
        new Date("2026-11-01T00:00:00Z"),
      );
    expect(ics(d)).toContain("Oefentoets");
    expect(ics(off(d, QUIZ))).not.toContain("Oefentoets");
  });

  it("in the module guide and the module handbook", () => {
    const course = { name: "Databases", data: off(documentedCourse(), TEST1, ACT2) };
    const guide = moduleGuideDoc(course, "nl").sections[0]!.markdown;
    const handbook = moduleHandbookDoc(course, "nl").sections[0]!.markdown;
    expect(guide).not.toContain("Eindopdracht");
    expect(handbook).not.toContain("Eindopdracht");
    expect(handbook).not.toContain("Opdracht datamodel");
    expect(handbook).toContain("Les normaliseren");
  });
});
