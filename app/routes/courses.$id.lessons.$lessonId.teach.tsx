import type { Route } from "./+types/courses.$id.lessons.$lessonId.teach";
import { TeachLesson } from "~/components/lessonMode/TeachLesson";
import { lessonModeAction, lessonModePage } from "~/server/lessonMode.server";

export function meta({ loaderData: data }: Route.MetaArgs) {
  return [{ title: `${data?.lesson.title ?? ""} — LimeOnIt` }];
}

/** Lesson mode (step L1): give one lesson phase by phase. Same access as the course. */
export async function loader({ request, params }: Route.LoaderArgs) {
  return lessonModePage(request, params);
}

export async function action({ request, params }: Route.ActionArgs) {
  return lessonModeAction(request, params);
}

export default function TeachLessonPage({ loaderData }: Route.ComponentProps) {
  // Each label is its own run: another label starts the page afresh.
  return <TeachLesson key={loaderData.label ?? ""} {...loaderData} />;
}
