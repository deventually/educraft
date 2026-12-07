import type { ImageInput } from "~/lib/ai/types";
import type { CoursePrefill, InputField, TrackPrefillSource } from "~/lib/registry/types";
import type { CourseSchedule, Discipline, LessonPlace } from "~/lib/courses/types";
import type { ContextProfile } from "~/lib/context/types";
import type { TemplateValues } from "~/lib/template/interpolate";

/** The shape of a tool's input form: one entry per {@link InputField} name. */
export type FormValues = Record<string, string | number | boolean | string[] | ImageInput[]>;

/** The images of a tool's image fields: they travel to the API apart from the prompt. */
export function imagesOf(inputs: InputField[], values: FormValues): ImageInput[] {
  return inputs.flatMap((field) => {
    const value = values[field.name];
    return field.kind === "image" && Array.isArray(value)
      ? value.filter((v): v is ImageInput => typeof v === "object")
      : [];
  });
}

/**
 * Narrow form values to the placeholder-substitutable subset accepted by
 * `buildSystemPrompt`. Image arrays are dropped: they travel to the API in a
 * separate `images` field and never fill a `{{placeholder}}`. This is the one
 * seam between the client's {@link FormValues} and the engine's TemplateValues.
 */
export function toTemplateValues(values: FormValues): TemplateValues {
  const out: TemplateValues = {};
  for (const [key, value] of Object.entries(values)) {
    if (Array.isArray(value) && typeof value[0] === "object") continue;
    out[key] = value as TemplateValues[string];
  }
  return out;
}

/**
 * Initial form values for a set of fields. Each value is seeded so the stored
 * value always matches what the control renders — crucially for a `select`,
 * whose default is its first option's value. A controlled `<select>` whose
 * value matches no `<option>` visually shows the first option but holds `""`,
 * so the user's apparent choice would never reach the prompt.
 *
 * Exception: a `select` with a `placeholder` (and no explicit `defaultValue`)
 * seeds to `""`. The control then renders a leading empty option, so "no choice
 * yet" is a real, visible state — letting a `required` select force a conscious
 * pick instead of silently submitting its first option.
 */
export function defaultValuesFor(fields: InputField[]): FormValues {
  const values: FormValues = {};
  for (const f of fields) {
    if (f.defaultValue !== undefined) values[f.name] = f.defaultValue;
    else if (f.kind === "multiselect") values[f.name] = [];
    else if (f.kind === "boolean") values[f.name] = false;
    else if (f.kind === "number") values[f.name] = f.min ?? 0;
    else if (f.kind === "select")
      values[f.name] = f.placeholder ? "" : (f.options?.[0]?.value ?? "");
    else values[f.name] = "";
  }
  return values;
}

/**
 * Values derived from the selected teaching-context profile for any field that
 * declares `prefillFromProfile`. Lets a tool reuse what the profile already
 * states (e.g. a course level from the study year) instead of asking the
 * teacher again. Returns only the fields that resolve to a non-empty value; the
 * rest keep their normal defaults, and the prefilled fields stay editable.
 */
export function profilePrefillValues(
  fields: InputField[],
  profile: ContextProfile | null | undefined,
): FormValues {
  const out: FormValues = {};
  if (!profile) return out;
  const attrs = profile as unknown as Record<string, unknown>;
  for (const f of fields) {
    const spec = f.prefillFromProfile;
    if (!spec) continue;
    const sources = Array.isArray(spec.source) ? spec.source : [spec.source];
    const raw = sources.map((s) => attrs[s]).find((v) => v != null && v !== "");
    if (raw == null) continue;
    // With a map, translate the (stringified) source value; without one, copy
    // the raw value through, preserving its type (e.g. a numeric study year).
    const value = spec.map ? spec.map[String(raw)] : (raw as string | number);
    if (value != null && value !== "") out[f.name] = value;
  }
  return out;
}

/** A lesson or test of a course, as a tool opened from it sees it (P27.4). */
export interface CoursePrefillItem {
  id: string;
  title: string;
  week?: number;
  kind: "activity" | "assessment";
  /** A lesson's own goal (one sentence), when the teacher wrote one. */
  goal?: string;
  outcomeIds: string[];
  disciplineId?: string;
  /** A lesson's methods (with a blended preparation and follow-up), as `lessonBrief` writes them. */
  methods?: string;
  /** Where a lesson takes place, when the teacher set it on its card. */
  place?: LessonPlace;
}

/** The part of a course that fills course-backed fields (P20, 20.4). */
export interface CoursePrefillSource {
  outcomes: { id?: string; text: string }[];
  items?: CoursePrefillItem[];
  schedule?: CourseSchedule;
  disciplines?: Pick<Discipline, "id" | "name" | "hoursPerWeek">[];
}

/** The lessons just before an item that `earlierLessons` names: recent ones matter most. */
const EARLIER_LESSONS = 5;

const lines = (rows: string[]) => rows.map((r) => `- ${r}`).join("\n");

/** What each course source fills in; "" means it knows nothing for this item. */
function courseSourceValue(
  source: CoursePrefill["source"],
  course: CoursePrefillSource,
  item: CoursePrefillItem | undefined,
): string | number {
  if (source === "sessionMinutes") return lessonMinutes(course, item) ?? "";
  // A lesson's own place wins over the course's delivery mode.
  if (source === "deliveryMode" && item?.place)
    return item.place === "online" ? "online" : "in-person";
  if (source === "groupSize" || source === "deliveryMode") return course.schedule?.[source] ?? "";
  if (source === "lessonMethods") return item?.methods ?? "";
  if (source === "lessonGoal" && item?.goal) return item.goal;
  if (source === "learningOutcomes" || source === "lessonGoal") {
    const own = item ? course.outcomes.filter((o) => o.id && item.outcomeIds.includes(o.id)) : [];
    return lines((own.length > 0 ? own : course.outcomes).map((o) => o.text));
  }
  if (!item) return "";
  const discipline = course.disciplines?.find((d) => d.id === item.disciplineId);
  if (source === "itemTitle") return discipline ? `${discipline.name}: ${item.title}` : item.title;
  const week = item.week;
  if (week === undefined) return "";
  // With a discipline, prior knowledge is what that discipline taught before.
  const earlier = (course.items ?? [])
    .filter((i) => i.kind === "activity" && i.week !== undefined && i.week < week)
    .filter((i) => !discipline || i.disciplineId === discipline.id)
    .sort((a, b) => (a.week ?? 0) - (b.week ?? 0))
    .slice(-EARLIER_LESSONS);
  return lines(earlier.map((i) => `Week ${i.week}: ${i.title}`));
}

/**
 * A lesson's length: with a discipline that has hours per week, its share of that week
 * (the hours over its lessons that week, rounded to 5 minutes, never longer than a session);
 * otherwise the session length.
 */
function lessonMinutes(
  course: CoursePrefillSource,
  item: CoursePrefillItem | undefined,
): number | undefined {
  const session = course.schedule?.sessionMinutes;
  const hours = course.disciplines?.find((x) => x.id === item?.disciplineId)?.hoursPerWeek;
  if (!item || hours === undefined || item.week === undefined) return session;
  const lessons = (course.items ?? []).filter(
    (i) => i.disciplineId === item.disciplineId && i.week === item.week,
  ).length;
  const share = Math.round((hours * 60) / Math.max(lessons, 1) / 5) * 5;
  return session === undefined ? share : Math.min(share, session);
}

/**
 * Initial values for fields that declare `prefillFromCourse`. Without an item: the course's
 * learning outcomes, one per line (`- <text>`). Opened from a lesson or test (`itemId`):
 * its own outcomes, its title and the lessons before it. Only fields that resolve to a
 * non-empty value are returned; the prefilled fields stay editable.
 */
export function coursePrefillValues(
  fields: InputField[],
  course: CoursePrefillSource | null | undefined,
  itemId?: string,
): FormValues {
  const out: FormValues = {};
  if (!course) return out;
  const item = itemId ? course.items?.find((i) => i.id === itemId) : undefined;
  for (const f of fields) {
    if (!f.prefillFromCourse) continue;
    const value = courseSourceValue(f.prefillFromCourse.source, course, item);
    if (value !== "") out[f.name] = value;
  }
  return out;
}

/** Initial values for fields that declare `prefillFromTrack` (P38.4); only non-empty ones. */
export function trackPrefillValues(
  fields: InputField[],
  track: Partial<Record<TrackPrefillSource, string>> | null | undefined,
): FormValues {
  const out: FormValues = {};
  if (!track) return out;
  for (const f of fields) {
    const value = f.prefillFromTrack && track[f.prefillFromTrack.source];
    // A choice is filled only with one of its own options (the milestone picks the moment).
    if (value && (!f.options || f.options.some((o) => o.value === value))) out[f.name] = value;
  }
  return out;
}
