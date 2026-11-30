/**
 * Lesson mode (step L1): the teacher page and the presenter screen of one lesson. Same access as
 * the course (`loadCourse`): the owner and the course's members. Only a lesson with methods can
 * be taught; the run itself lives in the teacher's browser.
 */
import { loadCourse } from "./courses.server";

export async function lessonModePage(request: Request, params: { id?: string; lessonId?: string }) {
  const { course } = await loadCourse(request, params.id);
  const lesson = course.data.activities.find(
    (a) => a.id === params.lessonId && a.kind === "lesson",
  );
  if (!lesson?.methods?.length) throw new Response("Not Found", { status: 404 });
  return {
    course: { id: course.id, name: course.name },
    lesson: { id: lesson.id, title: lesson.title, goal: lesson.goal, methods: lesson.methods },
    limit: course.data.schedule?.sessionMinutes,
  };
}
