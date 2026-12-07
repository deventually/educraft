/**
 * Blended lessons: a preparation before the lesson (a knowledge clip, a short quiz) and a
 * follow-up after it, each with its own methods from the catalogue and its own place. Both are
 * optional: a lesson stays one part until the teacher adds one. Pure, no server and no AI.
 */
import { z } from "zod";
import type { Locale } from "~/lib/i18n";
import { getMethod } from "~/lib/methods/catalogue";
import { optionalNumber, optionalText } from "./intentFields";
import { changeMethods, methodsBrief } from "./lessonMethods";
import { COURSE_LIMITS } from "./schema";
import {
  type Activity,
  BLENDED_PARTS,
  type BlendedPart,
  type BlendedPartId,
  type CourseData,
  LESSON_PLACES,
  type LessonMethod,
  type LessonPlace,
} from "./types";

export const BLENDED_INTENTS = [
  "add-blended-part",
  "remove-blended-part",
  "set-blended-place",
  "add-blended-method",
  "remove-blended-method",
] as const;
export type BlendedIntent = (typeof BLENDED_INTENTS)[number];

export type BlendedEdit = { activityId: string; part: BlendedPartId } & (
  | { intent: "add-blended-part" }
  | { intent: "remove-blended-part" }
  | { intent: "set-blended-place"; place?: LessonPlace }
  | { intent: "add-blended-method"; methodId: string; minutes?: number; note?: string }
  | { intent: "remove-blended-method"; methodId: string }
);

const Id = z.string().min(1).max(COURSE_LIMITS.id);
const Base = z.object({ id: Id, part: z.enum(BLENDED_PARTS) });
const Method = Id.refine((id) => getMethod(id) !== undefined);
const AddForm = Base.extend({
  method: Method,
  minutes: optionalNumber(1, COURSE_LIMITS.sessionMinutes.max, true),
  note: optionalText(COURSE_LIMITS.methodNote),
});
const PlaceForm = Base.extend({ place: z.enum(["", ...LESSON_PLACES]) });

const isIntent = (v: unknown): v is BlendedIntent => BLENDED_INTENTS.includes(v as BlendedIntent);
const fieldsOf = (fd: FormData) =>
  Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === "string"));

/** One of the blended forms of a lesson card; `null` for another intent or anything off. */
export function parseBlendedEdit(fd: FormData): BlendedEdit | null {
  const intent = fd.get("intent");
  if (!isIntent(intent)) return null;
  const raw = fieldsOf(fd);
  if (intent === "add-blended-method") {
    const f = AddForm.safeParse(raw);
    if (!f.success) return null;
    const { id, part, method, minutes, note } = f.data;
    return {
      intent,
      activityId: id,
      part,
      methodId: method,
      ...(minutes !== undefined && { minutes }),
      ...(note && { note }),
    };
  }
  if (intent === "remove-blended-method") {
    const f = Base.extend({ method: Method }).safeParse(raw);
    return f.success
      ? { intent, activityId: f.data.id, part: f.data.part, methodId: f.data.method }
      : null;
  }
  if (intent === "set-blended-place") {
    const f = PlaceForm.safeParse(raw);
    if (!f.success) return null;
    const { id, part, place } = f.data;
    return { intent, activityId: id, part, ...(place && { place }) };
  }
  const f = Base.safeParse(raw);
  if (!f.success) return null;
  const at = { activityId: f.data.id, part: f.data.part };
  return intent === "add-blended-part" ? { intent, ...at } : { intent, ...at };
}

export type BlendedEditResult =
  | { ok: true; data: CourseData }
  | { ok: false; error: "invalid" | "duplicate" | "full" };

/** The part as it is after the edit; `null` removes it. */
function nextPart(
  now: BlendedPart | undefined,
  e: BlendedEdit,
): { ok: true; part: BlendedPart | null } | { ok: false; error: "invalid" | "duplicate" | "full" } {
  if (e.intent === "add-blended-part")
    return now ? { ok: false, error: "invalid" } : { ok: true, part: {} };
  if (!now) return { ok: false, error: "invalid" };
  if (e.intent === "remove-blended-part") return { ok: true, part: null };
  const { place: _place, methods: _methods, ...rest } = now;
  if (e.intent === "set-blended-place")
    return {
      ok: true,
      part: {
        ...rest,
        ...(now.methods && { methods: now.methods }),
        ...(e.place && { place: e.place }),
      },
    };
  const changed = changeMethods(
    now.methods ?? [],
    e.intent === "remove-blended-method"
      ? { remove: e.methodId }
      : { add: { methodId: e.methodId, minutes: e.minutes, note: e.note } },
  );
  if (!changed.ok) return changed;
  return {
    ok: true,
    part: {
      ...rest,
      ...(changed.methods.length > 0 && { methods: changed.methods }),
      ...(now.place && { place: now.place }),
    },
  };
}

export function applyBlendedEdit(d: CourseData, e: BlendedEdit): BlendedEditResult {
  const lesson = d.activities.find((a) => a.id === e.activityId && a.kind === "lesson");
  if (!lesson) return { ok: false, error: "invalid" };
  const r = nextPart(lesson[e.part], e);
  if (!r.ok) return r;
  const { [e.part]: _old, ...rest } = lesson;
  const updated: Activity = r.part ? { ...rest, [e.part]: r.part } : rest;
  return {
    ok: true,
    data: { ...d, activities: d.activities.map((a) => (a.id === lesson.id ? updated : a)) },
  };
}

/** Every method of a lesson: the preparation's, its own and the follow-up's, in that order. */
export function allMethods(a: Activity): LessonMethod[] {
  return [...(a.prepare?.methods ?? []), ...(a.methods ?? []), ...(a.followUp?.methods ?? [])];
}

const PART_HEADING: Record<BlendedPartId, Record<Locale, string>> = {
  prepare: {
    nl: "Voorbereiding door studenten vóór de les",
    en: "Preparation by students before the lesson",
  },
  followUp: {
    nl: "Verwerking door studenten na de les",
    en: "Follow-up by students after the lesson",
  },
};
const PLACE: Record<LessonPlace, Record<Locale, string>> = {
  "on-site": { nl: "fysiek", en: "on site" },
  online: { nl: "online", en: "online" },
};

function partBrief(lesson: Activity, part: BlendedPartId, locale: Locale): string {
  const p = lesson[part];
  const rows = methodsBrief(p?.methods, locale).split("\n").slice(1);
  if (!p || rows.length === 0) return "";
  const where = p.place ? ` (${PLACE[p.place][locale]})` : "";
  return [`${PART_HEADING[part][locale]}${where}:`, ...rows].join("\n");
}

/**
 * The whole lesson as a tool reads it (Les voorbereiden): the preparation, the lesson's own
 * methods and the follow-up, each only when it has methods. Without blended parts it is exactly
 * `methodsBrief` of the lesson.
 */
export function lessonBrief(lesson: Activity, locale: Locale): string {
  return [
    partBrief(lesson, "prepare", locale),
    methodsBrief(lesson.methods, locale),
    partBrief(lesson, "followUp", locale),
  ]
    .filter(Boolean)
    .join("\n");
}
