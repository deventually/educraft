/**
 * Lesson mode: the teacher page and the presenter screen of one lesson. Same access as the
 * course (`loadCourse`): the owner and the course's members. Only a lesson with methods can be
 * taught; the run itself lives in the teacher's browser until "Rond de les af", when the teacher
 * keeps it with the lesson (step L3, their own, never shared).
 */
import { loadCourse } from "./courses.server";
import { lessonRunLabels, recentLessonRuns, saveLessonRun } from "./repositories/lessonRuns.server";
import { historyOf } from "~/lib/lessonMode/history";
import { readLabel } from "~/lib/lessonMode/label";
import { LessonLookSchema } from "~/lib/lessonMode/look";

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
  const { last, others } = historyOf(await recentLessonRuns(user.id, course.id, lesson.id), label);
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
    last: last ? { look: last.look, at: last.at } : null,
    others,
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
    lesson: { id: lesson.id, title: lesson.title, goal: lesson.goal, methods: lesson.methods },
  };
}

export type SaveRunResult = { ok: boolean; intent: "save-run" };

/** `save-run`: keeps the lesson as it was given, re-parsed at the boundary. */
export async function lessonModeAction(
  request: Request,
  params: { id?: string; lessonId?: string },
): Promise<SaveRunResult> {
  const { user, course, lesson } = await loadLesson(request, params);
  const fd = await request.formData();
  const result = { intent: "save-run" as const };
  if (fd.get("intent") !== "save-run") return { ok: false, ...result };
  let raw: unknown;
  try {
    raw = JSON.parse(String(fd.get("look") ?? ""));
  } catch {
    return { ok: false, ...result };
  }
  const look = LessonLookSchema.safeParse(raw);
  if (!look.success) return { ok: false, ...result };
  await saveLessonRun(user.id, course.id, lesson.id, look.data);
  return { ok: true, ...result };
}
