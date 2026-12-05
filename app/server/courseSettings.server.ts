/**
 * The `settings` intent of a design's page: its name, context profile and form, and the details
 * its form asks with them (`sizeSettings`): a course its EC and start date, a single test its
 * study year and examiners. The form changes only when the design fits it (`sizeRefusals`), so
 * nothing it holds goes out of sight.
 */
import type { User } from "./auth.server";
import { linesOfCourse } from "./repositories/learningLines.server";
import { programmesOfCourse } from "./repositories/programmes.server";
import { type Course, updateCourse } from "./repositories/courses.server";
import { applyCourseIntent } from "~/lib/courses/intents";
import { COURSE_LIMITS } from "~/lib/courses/schema";
import { sizeFromForm } from "~/lib/courses/size";
import { sizeRefusals } from "~/lib/courses/sizeSettings";
import { getMessages, type Locale } from "~/lib/i18n";

/** The module details: the details form of a single test carries two of them. */
const MODULE = [
  "code",
  "studyYear",
  "phase",
  "leader",
  "examiners",
  "description",
  "literature",
] as const;

/** Each detail goes through the same intent boundary as the rest of the editor. */
const DETAILS = [
  [["ec"], "set-ec"],
  [["startDate"], "set-start-date"],
  [MODULE, "set-module"],
] as const;

export async function saveCourseSettings(
  user: User,
  course: Course,
  fd: FormData,
  locale: Locale,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const m = getMessages(locale);
  const name = String(fd.get("name") ?? "").trim();
  if (!name || name.length > COURSE_LIMITS.title) return { ok: false, error: m.courses.errorName };
  // Only the owner chooses the context profile; an editor's form has no such field.
  const contextProfileId =
    course.ownerId === user.id
      ? String(fd.get("contextProfileId") ?? "") || null
      : course.contextProfileId;
  let data = course.data;
  for (const [fields, intent] of DETAILS) {
    if (!fields.some((f) => fd.has(f))) continue;
    const one = new FormData();
    one.set("intent", intent);
    // A field this form leaves out keeps its value (a single test sends two module details).
    for (const field of fields) one.set(field, String(fd.get(field) ?? data[field] ?? ""));
    const r = applyCourseIntent(data, one);
    if (!r.ok) return { ok: false, error: m.courses.errorInvalid };
    data = r.data;
  }
  // The form of the design (design routes, step 6); a form without the field leaves it.
  if (fd.has("size")) {
    const size = sizeFromForm(fd.get("size"));
    if (size === null) return { ok: false, error: m.courses.errorInvalid };
    if (size !== data.size) {
      const why = sizeRefusals(data, { placed: await isPlaced(user, course.id) }, size ?? "course");
      if (why.length > 0) {
        const f = m.designForm;
        return { ok: false, error: [f.refusedChange, ...why.map((r) => f.refused[r])].join(" ") };
      }
    }
    const { size: _old, ...rest } = data;
    data = size ? { ...rest, size } : rest;
  }
  const saved = await updateCourse(user.id, course.id, { name, contextProfileId, data }).catch(
    () => null,
  );
  return saved ? { ok: true } : { ok: false, error: m.courses.errorInvalid };
}

/** Whether the course sits in a programme or a learning line: then it stays a course. */
async function isPlaced(user: User, courseId: string): Promise<boolean> {
  if ((await programmesOfCourse(courseId)).length > 0) return true;
  return (await linesOfCourse(user, courseId)).length > 0;
}
