/**
 * What a new design starts with (ontwerp per vorm, deel 2): "Wat maak je?" first, then only the
 * fields of that form (`SizeShape.asks`). A course starts empty, as before. Length, group and
 * delivery go into the schedule. A single lesson and a single test get their one card at once,
 * named after the design, so the teacher starts on the thing itself. Pure: the route creates
 * the course.
 */
import { z } from "zod";
import { getMethod } from "~/lib/methods/catalogue";
import * as edit from "./edit";
import { optionalNumber } from "./intentFields";
import { COURSE_LIMITS, emptyCourseData } from "./schema";
import { type StartField, sizeFromForm, sizeShape } from "./size";
import { ASSESSMENT_KINDS, type CourseData, DELIVERY_MODES, LESSON_PLACES } from "./types";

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
  // A method of the fixed list, by id; anything else is refused.
  method: z
    .string()
    .optional()
    .transform((v) => v || undefined)
    .refine((v) => v === undefined || getMethod(v) !== undefined),
  testKind: choice(ASSESSMENT_KINDS),
} satisfies Record<StartField, z.ZodType>);

/**
 * The data of a new design from the create form: `undefined` for a course (empty, the default),
 * `null` for an unknown form or a field out of range. Only the fields the form asks
 * (`sizeShape(size).asks`) are read; the rest is ignored.
 */
export function newDesignData(fd: FormData, name: string): CourseData | undefined | null {
  const size = sizeFromForm(fd.get("size"));
  if (size === null) return null;
  if (size === undefined) return undefined;
  const shape = sizeShape(size);
  const asked: Record<string, string> = {};
  for (const key of shape.asks) {
    const v = fd.get(key);
    if (typeof v === "string") asked[key] = v;
  }
  const r = Fields.safeParse(asked);
  if (!r.success) return null;
  const f = r.data;
  const start = edit.setSchedule(
    { size, ...emptyCourseData() },
    { sessionMinutes: f.sessionMinutes, groupSize: f.groupSize, deliveryMode: f.deliveryMode },
  );
  if (!shape.single) return start;
  // The one card, named after the design: a lesson where the form has lessons, else a test.
  return shape.lessons
    ? edit.addActivity(start, {
        title: name,
        kind: "lesson",
        outcomeIds: [],
        ...(f.place ? { place: f.place } : {}),
        ...(f.method ? { methods: [startMethod(f.method)] } : {}),
      })
    : // A test always has a kind: summative unless the teacher says formative.
      edit.addAssessment(start, { title: name, kind: f.testKind ?? "summative", coverage: [] });
}

/** The method a single lesson starts with, with its learning strategies, as an added one gets. */
function startMethod(methodId: string) {
  const strategies = getMethod(methodId)?.strategies ?? [];
  return { methodId, ...(strategies.length ? { strategies: [...strategies] } : {}) };
}
