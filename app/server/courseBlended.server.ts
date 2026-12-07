/**
 * Blended lessons on the course page: add or remove a preparation or follow-up, set where it
 * happens, and add or take out its methods. The pure work is `~/lib/courses/blended`; no AI.
 * Like the lesson's own methods, this changes the design's content, so it is for whoever may
 * change it (owner, co-owner, editor: BESLUIT-2026-11-10-5); the repository scopes the save.
 */
import type { User } from "./auth.server";
import { type Course, updateCourse } from "./repositories/courses.server";
import {
  applyBlendedEdit,
  BLENDED_INTENTS,
  type BlendedIntent,
  parseBlendedEdit,
} from "~/lib/courses/blended";
import type { BlendedPartId } from "~/lib/courses/types";
import { getMessages } from "~/lib/i18n";
import { getLocale } from "~/lib/i18n/locale.server";

export type BlendedActionResult =
  | { ok: true; intent: BlendedIntent; message: string; id: string; part: BlendedPartId }
  | { ok: false; intent: BlendedIntent; error: string };

/** The blended intents of the course page; null for any other intent. */
export async function blendedAction(
  request: Request,
  user: User,
  course: Course,
): Promise<BlendedActionResult | null> {
  const fd = await request.clone().formData();
  const intent = fd.get("intent");
  if (!BLENDED_INTENTS.includes(intent as BlendedIntent)) return null;
  const asked = intent as BlendedIntent;
  const m = getMessages(getLocale(request)).courseBlended;
  const edit = parseBlendedEdit(fd);
  const r = edit ? applyBlendedEdit(course.data, edit) : null;
  const saved =
    r?.ok && (await updateCourse(user.id, course.id, { data: r.data }).catch(() => null));
  if (!edit || !r?.ok || !saved)
    return { ok: false, intent: asked, error: m.errors[r && !r.ok ? r.error : "invalid"] };
  const messages: Record<BlendedIntent, string> = {
    "add-blended-part": m.added[edit.part],
    "remove-blended-part": m.removed[edit.part],
    "set-blended-place": m.placeSaved,
    "add-blended-method": m.methodAdded,
    "remove-blended-method": m.methodRemoved,
  };
  // The card moves keyboard focus by the lesson and part (a button that goes away).
  return {
    ok: true,
    intent: asked,
    message: messages[asked],
    id: edit.activityId,
    part: edit.part,
  };
}
