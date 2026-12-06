/**
 * "Onderbrengen bij een cursus" and "Losmaken" on the course page (Ontwerpen per vorm, deel 6).
 * The pure work is `~/lib/courses/place`, the writes `repositories/coursePlacement.server`; this
 * module parses the form (Zod), asks where the outcomes go when that is a real choice, and
 * answers.
 *
 * Who may (deel 7): only who would lose something takes it away. A move is for the owner of the
 * design, into a course they own or co-own; a detach for the owner of the course. A copy needs
 * only the right to change the course it goes into, so a co-owner or editor copies.
 */
import { z } from "zod";
import type { User } from "./auth.server";
import { redirectWithFlash } from "./flash.server";
import { type Course, getCourse, listCourses, updateCourse } from "./repositories/courses.server";
import { detachInto, moveDesignInto } from "./repositories/coursePlacement.server";
import { NEW_OUTCOME, type OutcomeChoices } from "~/lib/courses/cards";
import {
  detachFromCourse,
  isCourse,
  isLoose,
  type PlaceAsk,
  type PlaceError,
  type PlaceTarget,
  placeInCourse,
  placeOutcomes,
  suggestPlacement,
} from "~/lib/courses/place";
import { copiesByCard, originOf } from "~/lib/courses/origin";
import type { CardOriginData } from "~/lib/courses/origin";
import { COURSE_LIMITS } from "~/lib/courses/schema";
import { getMessages } from "~/lib/i18n";
import { fmt } from "~/lib/i18n/format";
import { getLocale } from "~/lib/i18n/locale.server";

/**
 * Where the cards of this design went and what the caller can open (deel 7): copies in any design
 * the caller works on, archived ones too. A colleague's copy the caller cannot see stays unseen.
 */
export async function cardOrigins(userId: string, designId: string): Promise<CardOriginData> {
  const designs = await listCourses(userId, { limit: 500, archived: "all" });
  return { copies: copiesByCard(designId, designs), open: designs.map((d) => d.id) };
}

/** The courses the caller may change, for a workshop, single lesson or single test; else none. */
export async function placeTargets(userId: string, design: Design): Promise<PlaceTarget[]> {
  if (!isLoose(design.data)) return [];
  const owns = design.role === "owner";
  return (await listCourses(userId, { limit: 500 }))
    .filter((c) => c.id !== design.id && isCourse(c.data))
    .map((c) => ({ id: c.id, name: c.name, move: owns && c.role !== "editor" }));
}

/**
 * The design being placed: the caller's role on it, or none for a colleague's design shared
 * with their team (P28.4), which they may only copy.
 */
type Design = { id: string; name: string; data: Course["data"]; role?: Course["role"] };

type Intent = "place-in-course" | "detach-card";

export type PlaceActionResult =
  | { ok: true; intent: Intent; message: string }
  | { ok: true; intent: "place-in-course"; ask: PlaceAsk }
  | { ok: false; intent: Intent; error: string };

const Id = z.string().min(1).max(COURSE_LIMITS.id);
const PlaceForm = z.object({
  targetId: Id,
  mode: z.enum(["move", "copy"]),
  week: z.union([z.literal(""), z.coerce.number().int().min(1).max(COURSE_LIMITS.week)]).optional(),
  confirm: z.literal("1").optional(),
});
const DetachForm = z.object({ id: Id });

const fieldsOf = (fd: FormData) =>
  Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === "string"));

/**
 * The placing intents of the course page, on a design the caller may change; null for any
 * other intent. A move throws its redirect to the course.
 */
export async function placeAction(
  request: Request,
  user: User,
  design: Design,
): Promise<PlaceActionResult | null> {
  const fd = await request.clone().formData();
  const intent = fd.get("intent");
  if (intent === "place-in-course") return place(request, user, design, fd);
  if (intent === "detach-card" && design.role)
    return detach(request, user, { ...design, role: design.role }, fd);
  return null;
}

async function place(
  request: Request,
  user: User,
  design: Design,
  fd: FormData,
): Promise<PlaceActionResult> {
  const intent = "place-in-course" as const;
  const m = getMessages(getLocale(request)).coursePlace;
  const form = PlaceForm.safeParse(fieldsOf(fd));
  const target =
    form.success && form.data.targetId !== design.id
      ? await getCourse(user.id, form.data.targetId)
      : null;
  const refuse = (error: string) => ({ ok: false as const, intent, error });
  if (!form.success || !target) return refuse(m.errors.notFound);
  const { mode, confirm } = form.data;
  const week = typeof form.data.week === "number" ? form.data.week : undefined;
  // Only who loses the design takes it away (deel 7): its owner; into a course they manage.
  if (mode === "move" && (design.role !== "owner" || target.role === "editor"))
    return refuse(m.errors.manageOnly);
  if (!isCourse(target.data) || !isLoose(design.data)) return refuse(m.errors.notCourse);

  // Ask only when there is a real choice: an outcome without its twin among the course's own.
  const suggested = suggestPlacement(design.data, target.data);
  const outcomes = placeOutcomes(design.data);
  const open = outcomes.some((o) => suggested[o.id] === NEW_OUTCOME);
  if (!confirm && open && target.data.outcomes.length > 0)
    return {
      ok: true,
      intent,
      ask: {
        targetId: target.id,
        targetName: target.name,
        mode,
        ...(week !== undefined && { week }),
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
  const placed = placeInCourse({ name: design.name, data: design.data }, target.data, choices, {
    mode,
    origin: originOf(design),
    ...(week !== undefined && { week }),
  });
  if (!placed.ok) return refuse(fmt(m.errors[ERRORS[placed.error]], { target: target.name }));
  if (mode === "copy") {
    const saved = await updateCourse(user.id, target.id, { data: placed.data }).catch(() => null);
    return saved
      ? { ok: true, intent, message: fmt(m.copied, { target: target.name }) }
      : refuse(m.errors.failed);
  }
  const moved = await moveDesignInto(user.id, design.id, target.id, placed.data).catch(() => false);
  if (!moved) return refuse(m.errors.failed);
  throw await redirectWithFlash(`/courses/${target.id}`, "designPlaced");
}

async function detach(
  request: Request,
  user: User,
  course: Design & { role: Course["role"] },
  fd: FormData,
): Promise<PlaceActionResult> {
  const intent = "detach-card" as const;
  const m = getMessages(getLocale(request)).coursePlace;
  const refuse = (error: string) => ({ ok: false as const, intent, error });
  if (course.role !== "owner") return refuse(m.errors.manageOnly);
  const form = DetachForm.safeParse(fieldsOf(fd));
  const taken = form.success ? detachFromCourse(course.data, form.data.id) : null;
  if (!taken?.ok) return refuse(m.errors.notFound);
  const made = await detachInto(user.id, course.id, taken).catch(() => null);
  return made
    ? { ok: true, intent, message: fmt(m.detached, { name: taken.name }) }
    : refuse(m.errors.failed);
}

const ERRORS = {
  "not-course": "notCourse",
  "not-loose": "notCourse",
  invalid: "invalid",
  limit: "limit",
} as const satisfies Record<PlaceError, string>;
