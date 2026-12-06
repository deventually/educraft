import { describe, expect, it } from "vitest";
import { emptyCourseData } from "~/lib/courses/schema";
import type { CourseData, CourseSize } from "~/lib/courses/types";
import { settingsSections, sizeRefusals, sizeSettings } from "~/lib/courses/sizeSettings";
import { alignedCourse } from "./fixtures";

const nothingHeld = { disciplines: false, members: false, programmes: false };

describe("the settings of a design per form (design routes, step 6)", () => {
  it("gives a course everything: study load, start date, the whole schedule, module and programme", () => {
    for (const size of [undefined, "course"] as const) {
      expect(sizeSettings(size)).toEqual({
        details: ["ec", "startDate"],
        schedule: ["weeks", "sessionsPerWeek", "sessionMinutes", "groupSize", "deliveryMode"],
        sections: [
          "disciplines",
          "moduleGuide",
          "evidence",
          "linkedWork",
          "programmes",
          "sharing",
          "members",
        ],
        copy: ["studyYear", "phase", "startDate"],
      });
    }
  });

  it("gives a workshop its length and group, linked work, sharing and members; no EC, module or programme", () => {
    expect(sizeSettings("workshop")).toEqual({
      details: [],
      schedule: ["sessionMinutes", "groupSize", "deliveryMode"],
      sections: ["linkedWork", "sharing", "members"],
      copy: [],
    });
  });

  it("gives a single lesson its length and group, without delivery mode (that is on its card) or members", () => {
    expect(sizeSettings("lesson")).toEqual({
      details: [],
      schedule: ["sessionMinutes", "groupSize"],
      sections: ["linkedWork", "sharing"],
      copy: [],
    });
  });

  it("gives a single test its study year and examiners, evidence, members and sharing; no schedule, EC or module", () => {
    expect(sizeSettings("test")).toEqual({
      details: ["studyYear", "examiners"],
      schedule: [],
      // Linked work stays: a test matrix made with a tool becomes the test's questions there.
      sections: ["evidence", "linkedWork", "sharing", "members"],
      copy: ["studyYear"],
    });
  });

  it("keeps a section the form does not need while it still holds something, so nothing goes out of sight", () => {
    expect(settingsSections("lesson", nothingHeld)).toEqual(["linkedWork", "sharing"]);
    expect(
      settingsSections("lesson", { disciplines: true, members: true, programmes: true }),
    ).toEqual(["disciplines", "linkedWork", "programmes", "sharing", "members"]);
    expect(settingsSections("course", nothingHeld)).toEqual(sizeSettings("course").sections);
  });
});

describe("changing the form of a design only when it fits", () => {
  const lessonOnly = (): CourseData => ({
    ...alignedCourse(),
    activities: [alignedCourse().activities[0]!],
    assessments: [],
  });
  const testOnly = (): CourseData => ({
    ...alignedCourse(),
    activities: [],
    assessments: [alignedCourse().assessments[1]!],
  });
  const refusals = (d: CourseData, to: CourseSize, placed = false) =>
    sizeRefusals(d, { placed }, to);

  it("lets anything that fits change, and an empty design become anything", () => {
    for (const to of ["course", "workshop", "lesson", "test"] as const)
      expect(refusals(emptyCourseData(), to)).toEqual([]);
    expect(refusals(alignedCourse(), "workshop")).toEqual([]);
    expect(refusals(lessonOnly(), "lesson")).toEqual([]);
    expect(refusals(testOnly(), "test")).toEqual([]);
    expect(refusals(testOnly(), "workshop")).toEqual([]);
  });

  it("refuses a single lesson while there are tests, and a single test while there are lessons", () => {
    expect(refusals({ ...lessonOnly(), assessments: testOnly().assessments }, "lesson")).toEqual([
      "tests",
    ]);
    expect(refusals({ ...testOnly(), activities: lessonOnly().activities }, "test")).toEqual([
      "lessons",
    ]);
  });

  it("refuses a single lesson or test with more than one card: that is a workshop", () => {
    const twoLessons = { ...alignedCourse(), assessments: [] };
    expect(refusals(twoLessons, "lesson")).toEqual(["oneCard"]);
    const twoTests = { ...alignedCourse(), activities: [] };
    expect(refusals(twoTests, "test")).toEqual(["oneCard"]);
    expect(refusals(alignedCourse(), "lesson")).toEqual(["tests", "oneCard"]);
  });

  it("keeps a course that is in a programme or learning line a course until it is taken out", () => {
    expect(refusals(emptyCourseData(), "workshop", true)).toEqual(["programmes"]);
    expect(refusals(emptyCourseData(), "course", true)).toEqual([]);
  });
});
