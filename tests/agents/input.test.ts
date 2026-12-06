import { describe, expect, it } from "vitest";
import { buildReviewMessage, courseKeys } from "~/lib/agents/input";
import { checkAlignment } from "~/lib/courses/alignment";
import type { CourseData } from "~/lib/courses/types";
import {
  ACT1,
  ACT2,
  LO1,
  LO2,
  QUIZ,
  TEST1,
  alignedCourse,
  itemizedCourse,
} from "../courses/fixtures";

describe("courseKeys (P21.1)", () => {
  it("maps short keys to real item ids, in course order", () => {
    expect(courseKeys(alignedCourse())).toEqual({
      L1: LO1,
      L2: LO2,
      A1: ACT1,
      A2: ACT2,
      T1: QUIZ,
      T2: TEST1,
    });
  });
});

describe("buildReviewMessage", () => {
  it("shows the course under short keys, never the stored ids", () => {
    const msg = buildReviewMessage({ course: alignedCourse(), alignment: [], rejected: [] }, "nl");
    expect(msg).toContain("L1");
    expect(msg).toContain("Je ontwerpt een datamodel.");
    expect(msg).toContain("Opdracht datamodel");
    expect(msg).toContain("Eindopdracht");
    expect(msg).toMatch(/T2[^\n]*L1 \(create\)/);
    expect(msg).not.toContain(LO1);
    expect(msg).not.toContain(TEST1);
  });

  it("shows the coverage that follows from the questions (P26.1)", () => {
    const msg = buildReviewMessage({ course: itemizedCourse(), alignment: [], rejected: [] }, "en");
    expect(msg).toMatch(/T2[^\n]*L1 \(create\), L2 \(understand\)/);
  });

  it("says whether an assessment is supervised, and nothing when the teacher did not say", () => {
    const course = alignedCourse();
    course.assessments[0] = { ...course.assessments[0]!, supervised: true };
    course.assessments[1] = { ...course.assessments[1]!, supervised: false };
    const nl = buildReviewMessage({ course, alignment: [], rejected: [] }, "nl");
    expect(nl).toMatch(/T1[^\n]*onder toezicht/);
    expect(nl).toMatch(/T2[^\n]*zonder toezicht/);
    const en = buildReviewMessage({ course, alignment: [], rejected: [] }, "en");
    expect(en).toMatch(/T1[^\n]*\bsupervised/);
    expect(en).toMatch(/T2[^\n]*unsupervised/);
    const unset = buildReviewMessage(
      { course: alignedCourse(), alignment: [], rejected: [] },
      "nl",
    );
    expect(unset).not.toContain("toezicht");
  });

  it("includes the study load when set", () => {
    const course = { ...alignedCourse(), ec: 5 };
    course.activities[0] = { ...course.activities[0]!, hours: 12 };
    const msg = buildReviewMessage({ course, alignment: [], rejected: [] }, "en");
    expect(msg).toContain("5 EC");
    expect(msg).toContain("12 h");
  });

  it("lists the deterministic findings so the hat does not repeat them", () => {
    const course = alignedCourse();
    course.assessments = course.assessments.filter((a) => a.id !== TEST1);
    const alignment = checkAlignment(course);
    const msg = buildReviewMessage({ course, alignment, rejected: [] }, "nl");
    expect(alignment.length).toBeGreaterThan(0);
    expect(msg).toContain("outcome-not-assessed: L1");
  });

  it("names the discipline of a discipline finding", () => {
    const course = alignedCourse();
    course.disciplines = [{ id: "hw", name: "Hardware" }];
    const alignment = checkAlignment(course);
    const msg = buildReviewMessage({ course, alignment, rejected: [] }, "en");
    expect(msg).toContain("- discipline-without-outcome: Hardware");
  });

  it("lists rejected findings so the hat does not raise them again", () => {
    const msg = buildReviewMessage(
      {
        course: alignedCourse(),
        alignment: [],
        rejected: [{ targetId: LO2, message: "Formulering is vaag." }],
      },
      "nl",
    );
    expect(msg).toContain("L2: Formulering is vaag.");
  });

  it("says 'none' for empty sections, in the requested language", () => {
    const nl = buildReviewMessage({ course: alignedCourse(), alignment: [], rejected: [] }, "nl");
    const en = buildReviewMessage({ course: alignedCourse(), alignment: [], rejected: [] }, "en");
    expect(nl).toContain("(geen)");
    expect(en).toContain("(none)");
  });
});

describe("buildReviewMessage per form (ontwerpen per vorm)", () => {
  const review = (course: CourseData, locale: "nl" | "en" = "nl") =>
    buildReviewMessage({ course, alignment: checkAlignment(course), rejected: [] }, locale);

  function singleLesson(): CourseData {
    return {
      size: "lesson",
      // Left over from before the design became a lesson: a lesson has no study load or weeks.
      ec: 5,
      schedule: { weeks: 8, sessionMinutes: 90, groupSize: 24 },
      outcomes: [{ id: LO1, text: "Je normaliseert een tabel tot 3NV.", bloom: "apply" }],
      activities: [
        {
          id: ACT1,
          title: "Normaliseren",
          kind: "lesson",
          outcomeIds: [LO1],
          goal: "Je zet een tabel om naar 3NV.",
          place: "on-site",
          methods: [
            { methodId: "lecture", minutes: 15, note: "de drie normaalvormen" },
            { methodId: "guided-practice", minutes: 30 },
          ],
        },
      ],
      assessments: [],
    };
  }

  it("names the form of a course, with its study load and weeks", () => {
    const course = { ...alignedCourse(), ec: 5, schedule: { weeks: 8 } };
    const msg = review(course, "en");
    expect(msg).toMatch(/<design form="course"[^>]*studyLoad="5 EC"/);
    expect(msg).toMatch(/<design[^>]*weeks="8"/);
    expect(msg).toContain("<assessments>");
  });

  it("gives a single lesson its length and group, without study load, weeks or tests", () => {
    const msg = review(singleLesson());
    expect(msg).toMatch(/<design form="lesson"[^>]*sessionLength="90 min"[^>]*groupSize="24"/);
    expect(msg).not.toContain("EC");
    expect(msg).not.toMatch(/weeks=/);
    expect(msg).not.toContain("<assessments>");
    expect(msg).toContain("<activities>");
  });

  it("shows what happens in a lesson: its goal, place and methods with minutes", () => {
    const nl = review(singleLesson(), "nl");
    expect(nl).toContain("Je zet een tabel om naar 3NV.");
    expect(nl).toMatch(/A1[^\n]*fysiek/);
    expect(nl).toContain("Klassikale uitleg / minicollege (15 min, de drie normaalvormen)");
    expect(nl).toContain("Begeleid oefenen (30 min)");
    const en = review(singleLesson(), "en");
    expect(en).toMatch(/A1[^\n]*on site/);
    expect(en).toContain("Guided practice (30 min)");
  });

  it("gives a single test its details, and no lessons block", () => {
    const course: CourseData = {
      size: "test",
      outcomes: [{ id: LO1, text: "Je ontwerpt een datamodel.", bloom: "create" }],
      activities: [],
      assessments: [
        {
          id: TEST1,
          title: "Ontwerptoets",
          kind: "summative",
          coverage: [{ outcomeId: LO1, bloom: "create" }],
          form: "Schriftelijk",
          grading: "grade",
          passMark: 55,
          conduct: "Open boek, zonder AI",
          parts: [{ id: "p1", title: "Het ERD", outcomeIds: [LO1], weight: 60, knockOut: true }],
        },
      ],
    };
    const nl = review(course, "nl");
    expect(nl).toMatch(/<design form="test"/);
    expect(nl).not.toContain("<activities>");
    expect(nl).toContain("Schriftelijk");
    expect(nl).toContain("cesuur 55%");
    expect(nl).toContain("Open boek, zonder AI");
    expect(nl).toMatch(/Het ERD[^\n]*L1[^\n]*60%[^\n]*knock-out/);
    expect(review(course, "en")).toContain("pass mark 55%");
  });

  it("gives a workshop its delivery, without study load or weeks, and keeps its tests", () => {
    const course: CourseData = {
      ...alignedCourse(),
      size: "workshop",
      ec: 2,
      schedule: { sessionMinutes: 180, groupSize: 16, deliveryMode: "online" },
    };
    const msg = review(course, "en");
    expect(msg).toMatch(
      /<design form="workshop"[^>]*sessionLength="180 min"[^>]*delivery="online"/,
    );
    expect(msg).not.toContain("EC");
    expect(msg).toContain("<assessments>");
  });
});
