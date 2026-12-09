/**
 * Lesson mode: the teacher page and the presenter screen of one lesson. Same access as the
 * course (`loadCourse`): the owner and the course's members. Only a lesson with methods can be
 * taught; the run itself lives in the teacher's browser until "Rond de les af", when the teacher
 * keeps it with the lesson (step L3, their own). Notes the teacher ticks are shown to the
 * course's other editors, with the teacher's name (BESLUIT-2026-12-09-1).
 */
import { z } from "zod";
import { loadCourse } from "./courses.server";
import { updateCourse } from "./repositories/courses.server";
import {
  colleagueNotes,
  lessonRunLabels,
  recentLessonRuns,
  saveLessonRun,
  setNoteShared,
} from "./repositories/lessonRuns.server";
import { historyOf } from "~/lib/lessonMode/history";
import { readLabel } from "~/lib/lessonMode/label";
import { LessonLookSchema } from "~/lib/lessonMode/look";
import { PREPARED_MAX, PreparedPromptSchema } from "~/lib/lessonMode/live";
import { withKept, withPrepared } from "~/lib/lessonMode/prepared";
import { COURSE_LIMITS } from "~/lib/courses/schema";

const labelOf = (request: Request) => readLabel(new URL(request.url).searchParams.get("label"));

async function loadLesson(request: Request, params: { id?: string; lessonId?: string }) {
  const { user, course } = await loadCourse(request, params.id);
  const lesson = course.data.activities.find(
    (a) => a.id === params.lessonId && a.kind === "lesson",
  );
  if (!lesson?.methods?.length) throw new Response("Not Found", { status: 404 });
  return { user, course, lesson };
}

export async function lessonModePage(request: Request, params: { id?: string; lessonId?: string }) {
  const { user, course, lesson } = await loadLesson(request, params);
  const label = labelOf(request);
  // The last time with this label, and the latest time of each other group, to compare.
  const runs = await recentLessonRuns(user.id, course.id, lesson.id);
  const { last, others } = historyOf(runs, label);
  // The run behind "last time", so the teacher can share or take back one of its notes.
  const lastRun = last && runs.find((r) => (r.look.label ?? null) === label);
  return {
    // Who this time is for ("batch 1"), from the address; the labels used before, to pick again.
    label,
    labels: await lessonRunLabels(user.id, course.id, lesson.id),
    course: { id: course.id, name: course.name },
    lesson: {
      id: lesson.id,
      title: lesson.title,
      goal: lesson.goal,
      methods: lesson.methods,
      // Blended: what students did before and do after; the presenter screen gets neither.
      prepare: lesson.prepare,
      followUp: lesson.followUp,
    },
    limit: course.data.schedule?.sessionMinutes,
    last:
      last && lastRun
        ? { id: lastRun.id, look: last.look, at: last.at, shared: lastRun.shared }
        : null,
    others,
    // What colleagues who give this course chose to share, with their name.
    colleagues: (await colleagueNotes(user.id, course.id, lesson.id)).map((c) => ({
      ...c,
      at: c.at.toISOString(),
    })),
  };
}

/** The presenter screen gets the lesson only: never the teacher's notes of last time. */
export async function lessonScreenPage(
  request: Request,
  params: { id?: string; lessonId?: string },
) {
  const { course, lesson } = await loadLesson(request, params);
  return {
    label: labelOf(request),
    course: { id: course.id, name: course.name },
    lesson: {
      id: lesson.id,
      title: lesson.title,
      goal: lesson.goal,
      // The prepared statements stay on the teacher's page: the screen shows one when it is put on.
      methods: lesson.methods?.map(({ prompts: _, ...m }) => m),
    },
  };
}

export type SaveRunResult = {
  ok: boolean;
  intent: "save-run" | "save-prompts" | "keep-prompt" | "share-note";
};

/** The notes (indices) the teacher ticked to share; none when the field is left out. */
const ShareSchema = z.array(z.number().int().min(0).max(199)).max(200);

const PreparedSchema = z
  .array(
    z.object({
      methodId: z.string().min(1).max(COURSE_LIMITS.id),
      prompts: z.array(PreparedPromptSchema).max(PREPARED_MAX),
    }),
  )
  .max(COURSE_LIMITS.lessonMethods);

function parseJson(value: FormDataEntryValue | null): unknown {
  try {
    return JSON.parse(String(value ?? ""));
  } catch {
    return null;
  }
}

/**
 * `save-run`: keeps the lesson as it was given, re-parsed at the boundary. `save-prompts`: the
 * statements prepared before the lesson go into the lesson's design, for every next time.
 * `keep-prompt`: one statement added during the lesson goes there too. Both only for whoever
 * may change the course (`updateCourse`).
 */
export async function lessonModeAction(
  request: Request,
  params: { id?: string; lessonId?: string },
): Promise<SaveRunResult> {
  const { user, course, lesson } = await loadLesson(request, params);
  const fd = await request.formData();
  if (fd.get("intent") === "save-prompts") {
    const refused = { ok: false, intent: "save-prompts" as const };
    const phases = PreparedSchema.safeParse(parseJson(fd.get("prompts")));
    const data = phases.success ? withPrepared(course.data, lesson.id, phases.data) : null;
    if (!data) return refused;
    const saved = await updateCourse(user.id, course.id, { data }).catch(() => null);
    return saved ? { ok: true, intent: "save-prompts" } : refused;
  }
  if (fd.get("intent") === "keep-prompt") {
    const refused = { ok: false, intent: "keep-prompt" as const };
    const prompt = PreparedPromptSchema.safeParse(parseJson(fd.get("prompt")));
    const data = prompt.success
      ? withKept(course.data, lesson.id, String(fd.get("methodId") ?? ""), prompt.data)
      : null;
    if (!data) return refused;
    const saved = await updateCourse(user.id, course.id, { data }).catch(() => null);
    return saved ? { ok: true, intent: "keep-prompt" } : refused;
  }
  if (fd.get("intent") === "share-note") {
    const note = z.coerce.number().int().min(0).safeParse(fd.get("note"));
    const ok =
      note.success &&
      (await setNoteShared(
        user.id,
        String(fd.get("run") ?? ""),
        note.data,
        fd.get("shared") === "true",
      ));
    return { ok, intent: "share-note" };
  }
  const result = { intent: "save-run" as const };
  if (fd.get("intent") !== "save-run") return { ok: false, ...result };
  const look = LessonLookSchema.safeParse(parseJson(fd.get("look")));
  const share = fd.has("share") ? ShareSchema.safeParse(parseJson(fd.get("share"))) : null;
  if (!look.success || (share && !share.success)) return { ok: false, ...result };
  await saveLessonRun(user.id, course.id, lesson.id, look.data, share?.data ?? []);
  return { ok: true, ...result };
}
