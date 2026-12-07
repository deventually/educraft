/**
 * The teacher's own hand on the methods of a lesson (the design routes): add a method from the
 * catalogue, or take one out. No AI: this works with or without the switch for proposals. The
 * catalogue's learning strategies come along with an added method.
 */
import { z } from "zod";
import type { Locale } from "~/lib/i18n";
import { getMethod } from "~/lib/methods/catalogue";
import { optionalNumber } from "./intentFields";
import { COURSE_LIMITS } from "./schema";
import type { CourseData, LessonMethod } from "./types";

export type MethodEdit =
  | { intent: "add-method"; activityId: string; methodId: string; minutes?: number }
  | { intent: "remove-method"; activityId: string; methodId: string };

const Id = z.string().min(1).max(COURSE_LIMITS.id);
const Minutes = optionalNumber(1, COURSE_LIMITS.sessionMinutes.max, true);

/** The add or remove form of one lesson; `null` for anything off or another intent. */
export function parseMethodEdit(fd: FormData): MethodEdit | null {
  const intent = fd.get("intent");
  if (intent !== "add-method" && intent !== "remove-method") return null;
  const id = Id.safeParse(fd.get("id"));
  const method = Id.safeParse(fd.get("method"));
  if (!id.success || !method.success || !getMethod(method.data)) return null;
  const base = { activityId: id.data, methodId: method.data };
  if (intent === "remove-method") return { intent, ...base };
  const minutes = Minutes.safeParse(fd.get("minutes") ?? undefined);
  if (!minutes.success) return null;
  return { intent, ...base, ...(minutes.data !== undefined ? { minutes: minutes.data } : {}) };
}

export type MethodEditResult =
  | { ok: true; data: CourseData }
  | { ok: false; error: "invalid" | "duplicate" | "full" };

/** A method added to or taken out of a list of methods (a lesson's, or a blended part's). */
export type MethodsChange =
  | { add: { methodId: string; minutes?: number; note?: string } }
  | { remove: string };

export function changeMethods(
  now: LessonMethod[],
  change: MethodsChange,
): { ok: true; methods: LessonMethod[] } | { ok: false; error: "duplicate" | "full" } {
  if ("remove" in change)
    return { ok: true, methods: now.filter((m) => m.methodId !== change.remove) };
  const { methodId, minutes, note } = change.add;
  if (now.some((m) => m.methodId === methodId)) return { ok: false, error: "duplicate" };
  if (now.length >= COURSE_LIMITS.lessonMethods) return { ok: false, error: "full" };
  const strategies = getMethod(methodId)?.strategies ?? [];
  return {
    ok: true,
    methods: [
      ...now,
      {
        methodId,
        ...(minutes !== undefined ? { minutes } : {}),
        ...(note ? { note } : {}),
        ...(strategies.length ? { strategies: [...strategies] } : {}),
      },
    ],
  };
}

export function applyMethodEdit(d: CourseData, e: MethodEdit): MethodEditResult {
  const lesson = d.activities.find((a) => a.id === e.activityId && a.kind === "lesson");
  if (!lesson) return { ok: false, error: "invalid" };
  const changed = changeMethods(
    lesson.methods ?? [],
    e.intent === "remove-method"
      ? { remove: e.methodId }
      : { add: { methodId: e.methodId, minutes: e.minutes } },
  );
  if (!changed.ok) return changed;
  const { methods: _old, ...rest } = lesson;
  const updated = changed.methods.length ? { ...rest, methods: changed.methods } : rest;
  return {
    ok: true,
    data: { ...d, activities: d.activities.map((a) => (a.id === lesson.id ? updated : a)) },
  };
}

const BRIEF_HEADING: Record<Locale, string> = {
  nl: "Werkvormen die al in deze les staan, in deze volgorde:",
  en: "Methods already in this lesson, in this order:",
};

/**
 * The methods of a lesson as a tool reads them (ontwerpen vanuit werkvormen): a heading, then
 * one method per line, in order, with its minutes and what it is about; "" without methods.
 */
export function methodsBrief(methods: LessonMethod[] | undefined, locale: Locale): string {
  const rows = (methods ?? []).flatMap((m) => {
    const method = getMethod(m.methodId);
    if (!method) return [];
    const minutes = m.minutes !== undefined ? ` (${m.minutes} min)` : "";
    return [`- ${method.name[locale]}${minutes}${m.note ? `: ${m.note}` : ""}`];
  });
  return rows.length ? [BRIEF_HEADING[locale], ...rows].join("\n") : "";
}
