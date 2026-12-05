/**
 * What the design shows for its size (design routes, step 6): only a course is planned in
 * weeks; a single lesson has no tests and a single test no lessons. Pure, no AI.
 */
import { COURSE_SIZES, type CourseSize } from "./types";

export interface SizeShape {
  /** The board groups by week, and a lesson can move to a week. */
  weeks: boolean;
  /** Lessons and assignments can be added. */
  lessons: boolean;
  /** Tests can be added. */
  tests: boolean;
  /** It can be placed in a programme, and so in a learning line: only a course. */
  programme: boolean;
}

const SHAPES: Record<CourseSize, SizeShape> = {
  course: { weeks: true, lessons: true, tests: true, programme: true },
  workshop: { weeks: false, lessons: true, tests: true, programme: false },
  lesson: { weeks: false, lessons: true, tests: false, programme: false },
  test: { weeks: false, lessons: false, tests: true, programme: false },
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
