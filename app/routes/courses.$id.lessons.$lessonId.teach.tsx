import type { Route } from "./+types/courses.$id.lessons.$lessonId.teach";
import { TeachLesson } from "~/components/lessonMode/TeachLesson";
import { lessonModePage } from "~/server/lessonMode.server";

export function meta({ loaderData: data }: Route.MetaArgs) {
  return [{ title: `${data?.lesson.title ?? ""} — LimeOnIt` }];
}

/** Lesson mode (step L1): give one lesson phase by phase. Same access as the course. */
export async function loader({ request, params }: Route.LoaderArgs) {
  return lessonModePage(request, params);
}

export default function TeachLessonPage({ loaderData }: Route.ComponentProps) {
  return <TeachLesson {...loaderData} />;
}
