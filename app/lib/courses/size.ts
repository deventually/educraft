/**
 * What a design asks of its size (design routes, step 6), in one place: only a course is planned
 * in weeks and has a study load; a single lesson has no tests and a single test no lessons. The
 * board, the check (`checkAlignment`), the progress and the AI's course steps all read this
 * shape, so no screen branches on the size itself. Pure, no AI.
 */
import { COURSE_SIZES, type CourseData, type CourseSize } from "./types";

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
  /** The design is its one card: a single lesson or a single test, made with the design. */
  single: boolean;
  /** What "Nieuw ontwerp" asks besides name and context (`newDesignData`), in this order. */
  asks: readonly StartField[];
  /** It can be placed in a programme, and so in a learning line: only a course. */
  programme: boolean;
  /**
   * How many learning outcomes the AI proposes when the design starts (`outcomeRange`): a few for
   * one session or one test; `null` for a course, where the study load decides.
   */
  outcomeCount: { min: number; max: number } | null;
}

/**
 * The fields a new design can ask: the schedule's length, group and delivery, the one lesson's
 * place and first method (ontwerpen vanuit werkvormen), and the one test's kind.
 */
export type StartField =
  | "sessionMinutes"
  | "groupSize"
  | "deliveryMode"
  | "place"
  | "method"
  | "testKind";

const SHAPES: Record<CourseSize, SizeShape> = {
  course: {
    weeks: true,
    lessons: true,
    tests: true,
    assessedBy: "summative",
    studyLoad: true,
    single: false,
    asks: [],
    programme: true,
    outcomeCount: null,
  },
  workshop: {
    weeks: false,
    lessons: true,
    tests: true,
    assessedBy: null,
    studyLoad: false,
    single: false,
    asks: ["sessionMinutes", "groupSize", "deliveryMode"],
    programme: false,
    outcomeCount: { min: 1, max: 3 },
  },
  lesson: {
    weeks: false,
    lessons: true,
    tests: false,
    assessedBy: null,
    studyLoad: false,
    single: true,
    asks: ["sessionMinutes", "groupSize", "place", "method"],
    programme: false,
    outcomeCount: { min: 1, max: 2 },
  },
  test: {
    weeks: false,
    lessons: false,
    tests: true,
    assessedBy: "any",
    studyLoad: false,
    single: true,
    asks: ["testKind"],
    programme: false,
    outcomeCount: { min: 1, max: 3 },
  },
};

export function sizeShape(size: CourseSize | undefined): SizeShape {
  return SHAPES[size ?? "course"];
}

/**
 * What the board may still add: lessons and tests where the size has them, and for a single
 * lesson or single test only its one card, while it is not there.
 */
export function canAdd(d: CourseData): { lessons: boolean; tests: boolean } {
  const shape = sizeShape(d.size);
  const room = !shape.single || d.activities.length + d.assessments.length === 0;
  return { lessons: shape.lessons && room, tests: shape.tests && room };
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
