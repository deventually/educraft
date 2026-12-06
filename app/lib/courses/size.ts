/**
 * What a design asks of its size (design routes, step 6), in one place: only a course is planned
 * in weeks and has a study load; a single lesson has no tests and a single test no lessons. The
 * board, the check (`checkAlignment`), the progress and the AI's course steps all read this
 * shape, so no screen branches on the size itself. Pure, no AI.
 */
import { COURSE_SIZES, type CourseSize } from "./types";

export interface SizeShape {
  /** The board groups by week, and a lesson can move to a week. */
  weeks: boolean;
  /** Lessons and assignments can be added. */
  lessons: boolean;
  /** Tests can be added. */
  tests: boolean;
  /**
   * What must test every learning outcome: a summative test (a course), any test (a single test,
   * which is the test itself), or nothing (a workshop or a single lesson, where a test is extra).
   */
  assessedBy: "summative" | "any" | null;
  /** EC and test weights that add up to 100%: the details of a course. */
  studyLoad: boolean;
}

const SHAPES: Record<CourseSize, SizeShape> = {
  course: { weeks: true, lessons: true, tests: true, assessedBy: "summative", studyLoad: true },
  workshop: { weeks: false, lessons: true, tests: true, assessedBy: null, studyLoad: false },
  lesson: { weeks: false, lessons: true, tests: false, assessedBy: null, studyLoad: false },
  test: { weeks: false, lessons: false, tests: true, assessedBy: "any", studyLoad: false },
};

export function sizeShape(size: CourseSize | undefined): SizeShape {
  return SHAPES[size ?? "course"];
}

/**
 * A size from a form: "course" or empty is a course (stored as no size), an unknown value is
 * `null` (refused).
 */
export function sizeFromForm(value: FormDataEntryValue | null): CourseSize | undefined | null {
  const raw = String(value ?? "");
  if (raw === "" || raw === "course") return undefined;
  return (COURSE_SIZES as readonly string[]).includes(raw) ? (raw as CourseSize) : null;
}
