/**
 * How far a course is, as the steps of backwards design: details, learning outcomes, then how
 * they are assessed, then the lessons towards that, the weeks, and the check. Pure and advisory,
 * like `checkAlignment`: it reads the course and its findings, never changes them, uses no AI.
 * A design walks only the steps of its size (`sizeShape`): a single lesson has no tests, a single
 * test no lessons, and only a course has a study load and weeks.
 */
import type { AlignmentFinding as Finding } from "./alignment";
import { activePart } from "./cards";
import { sizeShape } from "./size";
import type { CourseTab } from "./tabs";
import type { CourseData } from "./types";

/** The lessons and tests per week on the design (`ActivitiesSection`). */
const BOARD = "course-board";

type ProgressStepId = "details" | "outcomes" | "assessments" | "lessons" | "weeks" | "check";

export interface ProgressStep {
  id: ProgressStepId;
  /** The tab where the teacher does this step. */
  tab: CourseTab;
  /** The section on that tab, when the tab holds more than this step. */
  anchor?: string;
  complete: boolean;
  /** What is done of this step, out of `total` (outcomes assessed, items with a week, …). */
  done: number;
  total: number;
}

export interface CourseProgress {
  steps: ProgressStep[];
  complete: number;
  total: number;
  /** The first step that is not complete, or null when all are. */
  next: ProgressStep | null;
}

export function courseProgress(design: CourseData, findings: Finding[]): CourseProgress {
  // An inactive card is not progress (deel 5); the findings already leave it out.
  const d = activePart(design);
  const outcomes = d.outcomes.length;
  const missing = (code: Finding["code"]) => findings.filter((f) => f.code === code).length;
  const items = [...d.activities, ...d.assessments];
  const planned = items.filter((i) => i.week !== undefined).length;
  const assessed = outcomes - missing("outcome-not-assessed");
  const taught = outcomes - missing("outcome-not-taught");
  const shape = sizeShape(d.size);
  const all: (ProgressStep | false)[] = [
    shape.studyLoad && {
      id: "details",
      tab: "settings",
      anchor: "course-settings",
      ...count(d.ec === undefined ? 0 : 1, 1),
    },
    { id: "outcomes", tab: "design", anchor: "course-outcomes", ...count(outcomes, outcomes) },
    shape.assessedBy !== null && {
      id: "assessments",
      tab: "design",
      anchor: BOARD,
      ...count(assessed, outcomes),
      complete:
        outcomes > 0 &&
        d.assessments.some((a) => shape.assessedBy === "any" || a.kind === "summative") &&
        assessed === outcomes,
    },
    shape.lessons && {
      id: "lessons",
      tab: "design",
      anchor: BOARD,
      ...count(taught, outcomes),
      complete: outcomes > 0 && taught === outcomes && d.activities.length > 0,
    },
    shape.weeks && {
      id: "weeks",
      tab: "design",
      anchor: BOARD,
      ...count(planned, items.length),
      complete: outcomes > 0 && items.length > 0 && planned === items.length,
    },
    {
      id: "check",
      tab: "check",
      done: 0,
      total: findings.length,
      complete: outcomes > 0 && findings.length === 0,
    },
  ];
  const steps = all.filter((s): s is ProgressStep => s !== false);
  return {
    steps,
    complete: steps.filter((s) => s.complete).length,
    total: steps.length,
    next: steps.find((s) => !s.complete) ?? null,
  };
}

/**
 * No outcomes, lessons or tests yet: the course wizard offers how to start. A single lesson or
 * single test is made with its one card (`newDesignData`), so that card alone is still empty.
 */
export const isEmptyCourse = (d: CourseData): boolean =>
  d.outcomes.length === 0 &&
  d.activities.length + d.assessments.length <= (sizeShape(d.size).single ? 1 : 0);

const count = (done: number, total: number) => ({
  done,
  total,
  complete: total > 0 && done === total,
});
