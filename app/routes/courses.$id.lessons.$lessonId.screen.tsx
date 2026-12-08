import type { Route } from "./+types/courses.$id.lessons.$lessonId.screen";
import { PresenterScreen } from "~/components/lessonMode/PresenterScreen";
import { lessonScreenPage } from "~/server/lessonMode.server";

export function meta({ loaderData: data }: Route.MetaArgs) {
  return [{ title: `${data?.lesson.title ?? ""} — LimeOnIt` }];
}

/** The presenter screen of lesson mode: a window for the projector, outside the app shell. */
export async function loader({ request, params }: Route.LoaderArgs) {
  return lessonScreenPage(request, params);
}

export default function PresenterScreenPage({ loaderData }: Route.ComponentProps) {
  return (
    <PresenterScreen
      key={loaderData.label ?? ""}
      course={loaderData.course}
      lesson={loaderData.lesson}
      label={loaderData.label}
    />
  );
}
