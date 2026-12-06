/**
 * The row actions of the list of designs (design routes, part 4): `duplicate`, `archive` and
 * `restore`. Each is for the owner or a co-owner of the design; the repository refuses anyone
 * else. Duplicating reuses the copy for a new run (`copyCourse`): the same content, study year
 * and period, without the start date, sharing, members or linked work.
 */
import type { User } from "./auth.server";
import { setCourseArchived } from "./repositories/courseArchive.server";
import { copyCourse, getCourse } from "./repositories/courses.server";
import { COURSE_LIMITS } from "~/lib/courses/schema";
import { getMessages } from "~/lib/i18n";
import { getLocale } from "~/lib/i18n/locale.server";
import { fmt } from "~/lib/i18n/format";

const INTENTS = ["duplicate", "archive", "restore"] as const;
type DesignIntent = (typeof INTENTS)[number];

type DesignListResult =
  | { ok: true; intent: DesignIntent; message: string }
  | { ok: false; intent: DesignIntent; error: string };

const isDesignIntent = (v: unknown): v is DesignIntent => INTENTS.includes(v as DesignIntent);

/** The name of a copy, cut so "(kopie)" still fits within the title limit. */
function copyName(template: string, name: string): string {
  const room = COURSE_LIMITS.title - fmt(template, { name: "" }).length;
  return fmt(template, { name: name.slice(0, room).trim() });
}

/** One of the row actions; null for any other intent. */
export async function designListAction(
  request: Request,
  user: User,
  fd: FormData,
): Promise<DesignListResult | null> {
  const intent = fd.get("intent");
  if (!isDesignIntent(intent)) return null;
  const m = getMessages(getLocale(request)).designs;
  const id = String(fd.get("id") ?? "");
  const refused = { ok: false as const, intent, error: m.errorNotAllowed };

  if (intent === "duplicate") {
    const course = await getCourse(user.id, id);
    if (!course) return refused;
    const name = copyName(m.copyName, course.name);
    const { studyYear, phase } = course.data;
    const copy = await copyCourse(user.id, id, { name, studyYear, phase }).catch(() => null);
    return copy
      ? { ok: true, intent, message: fmt(m.toastDuplicated, { name: copy.name }) }
      : refused;
  }
  const archived = intent === "archive";
  if (!(await setCourseArchived(user.id, id, archived))) return refused;
  return { ok: true, intent, message: archived ? m.toastArchived : m.toastRestored };
}

/** "Terugzetten" on the design's own page: the `restore` intent for that design; null otherwise. */
export async function restoreOnPage(
  request: Request,
  user: User,
  courseId: string,
): Promise<DesignListResult | null> {
  const fd = await request.clone().formData();
  if (fd.get("intent") !== "restore") return null;
  fd.set("id", courseId);
  return designListAction(request, user, fd);
}
