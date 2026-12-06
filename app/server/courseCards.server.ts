/**
 * The card actions of a design (Ontwerpen per vorm, deel 5): duplicate a lesson or test card,
 * switch it off or on, and copy it into another design. The pure work is `~/lib/courses/cards`;
 * this module parses the form (Zod), checks who may do what and saves.
 *
 * Who may do what: duplicating and switching off change the design, so they are for whoever may
 * change its content (owner, co-owner, editor: BESLUIT-2026-11-10-5), like adding or removing a
 * card. A copy may come from any design the caller can read, also one a colleague shares with
 * their team (P28.4), and goes only into a design the caller may change (`getCourse`). The source
 * never changes; its linked work, lesson runs and reviews stay with it.
 */
import { z } from "zod";
import type { User } from "./auth.server";
import { type Course, getCourse, listCourses, updateCourse } from "./repositories/courses.server";
import {
  acceptsCard,
  type CardKind,
  cardOutcomes,
  type CopyAsk,
  copyCardTo,
  type CopyCardError,
  type CopyTarget,
  duplicateCard,
  findCard,
  hasRoom,
  NEW_OUTCOME,
  type OutcomeChoices,
  setCardActive,
  suggestOutcomes,
} from "~/lib/courses/cards";
import { originOf } from "~/lib/courses/origin";
import { COURSE_LIMITS } from "~/lib/courses/schema";
import type { CourseData } from "~/lib/courses/types";
import { getMessages } from "~/lib/i18n";
import { fmt } from "~/lib/i18n/format";
import { getLocale } from "~/lib/i18n/locale.server";

const KINDS: CardKind[] = ["activity", "assessment"];

/** The designs the caller may change, but `sourceId`: where "Kopiëren naar" can go. */
export async function copyTargets(userId: string, sourceId: string): Promise<CopyTarget[]> {
  return (await listCourses(userId, { limit: 500 }))
    .filter((c) => c.id !== sourceId)
    .map((c) => ({ id: c.id, name: c.name, accepts: KINDS.filter((k) => acceptsCard(c.data, k)) }))
    .filter((c) => c.accepts.length > 0);
}

type CardIntent = "duplicate-card" | "set-card-active" | "copy-card-to";

export type CardActionResult =
  | { ok: true; intent: CardIntent; message: string }
  | { ok: true; intent: "copy-card-to"; ask: CopyAsk }
  | { ok: false; intent: CardIntent; error: string };

const Id = z.string().min(1).max(COURSE_LIMITS.id);
const CardForm = z.object({ id: Id });
const ActiveForm = z.object({ id: Id, active: z.enum(["yes", "no"]) });
const CopyForm = z.object({ id: Id, targetId: Id, confirm: z.literal("1").optional() });

const formOf = async (request: Request) => request.clone().formData();
const fieldsOf = (fd: FormData) =>
  Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === "string"));

/**
 * The card intents of the course page, on a design the caller may change; null for any other
 * intent. The page's own loader already checked the caller's access to `course`.
 */
export async function cardAction(
  request: Request,
  user: User,
  course: Course,
): Promise<CardActionResult | null> {
  const fd = await formOf(request);
  const asked = fd.get("intent");
  if (asked === "copy-card-to") return copyCard(request, user, course, fd);
  if (asked !== "duplicate-card" && asked !== "set-card-active") return null;
  const intent: CardIntent = asked;
  const locale = getLocale(request);
  const m = getMessages(locale);
  const refused = (error: string) => ({ ok: false as const, intent, error });

  const form = (intent === "set-card-active" ? ActiveForm : CardForm).safeParse(fieldsOf(fd));
  const found = form.success ? findCard(course.data, form.data.id) : null;
  if (!form.success || !found) return refused(m.courses.errorNotFound);
  const title = found.card.title;
  let data: CourseData;
  let message: string;
  if (intent === "duplicate-card") {
    if (!acceptsCard(course.data, found.kind)) return refused(m.courseCards.errors.single);
    if (!hasRoom(course.data, found.kind)) return refused(m.courseCards.errors.limit);
    data = duplicateCard(course.data, found.card.id, fmt(m.courseCards.copyTitle, { title }));
    message = fmt(m.courseCards.duplicated, { title });
  } else {
    const active = "active" in form.data && form.data.active === "yes";
    data = setCardActive(course.data, found.card.id, active);
    message = fmt(active ? m.courseCards.activated : m.courseCards.deactivated, { title });
  }
  const saved = await updateCourse(user.id, course.id, { data }).catch(() => null);
  return saved ? { ok: true, intent, message } : refused(m.courses.errorInvalid);
}

/**
 * "Kopiëren naar" from a design the caller can read (the course page, or a colleague's shared
 * design); null for any other intent.
 */
export async function copyCardAction(
  request: Request,
  user: User,
  source: { id: string; name: string; data: CourseData },
): Promise<CardActionResult | null> {
  const fd = await formOf(request);
  return fd.get("intent") === "copy-card-to" ? copyCard(request, user, source, fd) : null;
}

async function copyCard(
  request: Request,
  user: User,
  source: { id: string; name: string; data: CourseData },
  fd: FormData,
): Promise<CardActionResult> {
  const intent = "copy-card-to" as const;
  const m = getMessages(getLocale(request));
  const c = m.courseCards.copy;
  const form = CopyForm.safeParse(fieldsOf(fd));
  const target =
    form.success && form.data.targetId !== source.id
      ? await getCourse(user.id, form.data.targetId)
      : null;
  const refuse = (error: CopyCardError) => ({
    ok: false as const,
    intent,
    error: fmt(c.errors[ERRORS[error]], { target: target?.name ?? "" }),
  });
  const found = form.success ? findCard(source.data, form.data.id) : null;
  if (!form.success || !target || !found) return refuse("not-found");
  if (!acceptsCard(target.data, found.kind)) return refuse("not-accepted");
  const { id, confirm } = form.data;

  // Ask only when there is a real choice: an outcome without its twin among the target's own.
  const suggested = suggestOutcomes(source.data, id, target.data);
  const outcomes = cardOutcomes(source.data, id);
  const open = outcomes.some((o) => suggested[o.id] === NEW_OUTCOME);
  if (!confirm && open && target.data.outcomes.length > 0)
    return {
      ok: true,
      intent,
      ask: {
        cardId: id,
        targetId: target.id,
        targetName: target.name,
        outcomes: outcomes.map((o) => ({
          id: o.id,
          text: o.text,
          choice: suggested[o.id] ?? NEW_OUTCOME,
        })),
        options: target.data.outcomes.map((o) => ({ id: o.id, text: o.text })),
      },
    };

  const choices: OutcomeChoices = confirm
    ? Object.fromEntries(outcomes.map((o) => [o.id, String(fd.get(`outcome:${o.id}`) ?? "")]))
    : suggested;
  const copied = copyCardTo(source.data, id, target.data, choices, originOf(source, id));
  if (!copied.ok) return refuse(copied.error);
  const saved = await updateCourse(user.id, target.id, { data: copied.data }).catch(() => null);
  if (!saved) return { ok: false, intent, error: m.courses.errorInvalid };
  return { ok: true, intent, message: fmt(c.done, { target: target.name }) };
}

const ERRORS = {
  "not-found": "notFound",
  "not-accepted": "notAccepted",
  invalid: "invalid",
  limit: "limit",
} as const satisfies Record<CopyCardError, string>;
