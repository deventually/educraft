/**
 * What a new design starts with (ontwerp per vorm, deel 2): "Wat maak je?" first, then only the
 * fields of that form. A course starts empty, as before. A workshop gets its length, group and
 * delivery in the schedule. A single lesson and a single test get their one card at once, named
 * after the design, so the teacher starts on the thing itself. Pure: the route creates the course.
 */
import { z } from "zod";
import * as edit from "./edit";
import { optionalNumber } from "./intentFields";
import { COURSE_LIMITS, emptyCourseData } from "./schema";
import { sizeFromForm } from "./size";
import {
  ASSESSMENT_KINDS,
  type CourseData,
  type CourseSchedule,
  DELIVERY_MODES,
  LESSON_PLACES,
} from "./types";

const choice = <T extends readonly [string, ...string[]]>(values: T) =>
  z
    .union([z.literal(""), z.enum(values)])
    .optional()
    .transform((v) => v || undefined);

const Fields = z.object({
  sessionMinutes: optionalNumber(
    COURSE_LIMITS.sessionMinutes.min,
    COURSE_LIMITS.sessionMinutes.max,
    true,
  ),
  groupSize: optionalNumber(1, COURSE_LIMITS.groupSize, true),
  deliveryMode: choice(DELIVERY_MODES),
  place: choice(LESSON_PLACES),
  testKind: choice(ASSESSMENT_KINDS),
});

/**
 * The data of a new design from the create form: `undefined` for a course (empty, the default),
 * `null` for an unknown form or a field out of range. Fields of another form are ignored.
 */
export function newDesignData(fd: FormData, name: string): CourseData | undefined | null {
  const size = sizeFromForm(fd.get("size"));
  if (size === null) return null;
  if (size === undefined) return undefined;
  const one = (key: string) => {
    const v = fd.get(key);
    return typeof v === "string" ? v : undefined;
  };
  const r = Fields.safeParse({
    sessionMinutes: one("sessionMinutes"),
    groupSize: one("groupSize"),
    deliveryMode: one("deliveryMode"),
    place: one("place"),
    testKind: one("testKind"),
  });
  if (!r.success) return null;
  const f = r.data;
  const start: CourseData = { size, ...emptyCourseData() };
  const timed = (schedule: CourseSchedule) =>
    edit.setSchedule(start, {
      sessionMinutes: f.sessionMinutes,
      groupSize: f.groupSize,
      ...schedule,
    });
  if (size === "workshop") return timed({ deliveryMode: f.deliveryMode });
  if (size === "lesson")
    return edit.addActivity(timed({}), {
      title: name,
      kind: "lesson",
      outcomeIds: [],
      ...(f.place ? { place: f.place } : {}),
    });
  // A test always has a kind: summative unless the teacher says formative.
  return edit.addAssessment(start, { title: name, kind: f.testKind ?? "summative", coverage: [] });
}
