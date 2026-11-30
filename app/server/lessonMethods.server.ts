/**
 * Proposing the methods of one lesson (the design routes, BESLUIT-2026-11-30-1), the server half:
 * its own switch (on request until its measurement is good, BESLUIT-2026-11-30-5), the quota,
 * the model call with the course's context, the checks of `app/lib/courses/designMethods.ts`, one retry. Only the lesson length the teacher
 * typed is kept before the call; the methods are a PROPOSAL until `apply-methods` sets what the
 * teacher ticks on the lesson.
 */
import {
  applyMethods,
  applyMethodsBrief,
  buildMethodsMessage,
  canProposeMethods,
  type MethodsProposal,
  parseMethodsBrief,
  parseMethodsProposal,
  parseMethodsSelection,
} from "~/lib/courses/designMethods";
import { applyMethodEdit, parseMethodEdit } from "~/lib/courses/lessonMethods";
import { getMessages, type Locale } from "~/lib/i18n";
import type { User } from "./auth.server";
import { requireFeature } from "./availability.server";
import {
  type CourseDesignError,
  courseContext,
  type DesignResult,
  propose,
  settle,
} from "./courseDesign.server";
import { quotaGate } from "./portfolioAi.server";
import { type Course, updateCourse } from "./repositories/courses.server";

/** What the course page's action answers for a methods intent. */
export type LessonMethodsActionResult =
  | { ok: true; intent: "propose-methods"; proposal: MethodsProposal; clipped: boolean }
  | { ok: true; intent: "apply-methods"; count: number }
  | { ok: true; intent: "add-method" | "remove-method" }
  | { ok: false; error: string; intent: string; notes?: string };

async function proposeMethods(
  user: User,
  course: Course,
  fd: FormData,
  locale: Locale,
): Promise<DesignResult<MethodsProposal>> {
  await requireFeature(user, "lessonMethods");
  const brief = parseMethodsBrief(fd);
  if (!brief) return { ok: false, error: "invalid" };
  if (!canProposeMethods(course.data, brief.activityId)) return { ok: false, error: "notReady" };
  const blocked = await quotaGate(user);
  if (blocked) return { ok: false, error: blocked };

  // Kept before the call, so a failed call does not lose what the teacher typed.
  const data = applyMethodsBrief(course.data, brief);
  if (data !== course.data) await updateCourse(user.id, course.id, { data });

  const context = await courseContext(course, locale);
  const message = buildMethodsMessage({ name: course.name, data, brief, context, locale });
  return propose(user, "lesson-methods@v1", message, locale, (raw) =>
    parseMethodsProposal(raw, { data, brief, context }),
  );
}

/**
 * The methods intents on the course page, or null for any other intent. The caller has loaded
 * the course for this user (owner or member); the repository scopes the save.
 */
export async function lessonMethodsIntent(
  user: User,
  course: Course,
  fd: FormData,
  locale: Locale,
): Promise<LessonMethodsActionResult | null> {
  const intent = fd.get("intent");
  const errors = getMessages(locale).courseDesign.methods.errors;
  if (intent === "add-method" || intent === "remove-method") {
    // The teacher's own hand: no AI, so no switch beyond the course itself.
    const edit = parseMethodEdit(fd);
    const r = edit ? applyMethodEdit(course.data, edit) : null;
    const saved =
      r?.ok && (await updateCourse(user.id, course.id, { data: r.data }).catch(() => null));
    if (!r?.ok || !saved)
      return { ok: false, intent, error: errors[r && !r.ok ? r.error : "invalid"] };
    return { ok: true, intent };
  }
  if (intent === "apply-methods") {
    await requireFeature(user, "lessonMethods");
    const selection = parseMethodsSelection(fd);
    const applied = selection ? applyMethods(course.data, selection) : null;
    const saved =
      applied?.ok &&
      (await updateCourse(user.id, course.id, { data: applied.data }).catch(() => null));
    if (!applied?.ok || !saved) return { ok: false, intent, error: errors.invalid };
    return { ok: true, intent, count: applied.count };
  }
  if (intent !== "propose-methods") return null;
  const r = await settle(proposeMethods(user, course, fd, locale));
  if (r.ok) return { ...r, intent };
  const fail: { error: CourseDesignError; notes?: string } = r;
  return {
    ok: false,
    intent,
    error: errors[fail.error],
    ...(fail.notes ? { notes: fail.notes } : {}),
  };
}
