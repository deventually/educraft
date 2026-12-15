/**
 * The statements of the course lesson a result is kept at, for its PowerPoint: a slide per
 * statement, with its answers in words. Only the caller's own link to a lesson of a course they
 * may read (`getCourse`); a plan at no lesson, or someone else's, has none.
 */
import { getCourse, listCourseLinksForUser } from "./repositories/courses.server";
import type { ExportStatement } from "~/lib/export/doc";
import { getMessages, type Locale } from "~/lib/i18n";
import { fmt } from "~/lib/i18n/format";
import { READINGS } from "~/lib/lessonMode/live";
import { getMethod } from "~/lib/methods/catalogue";
import { letterOf } from "~/lib/vote/choices";

export async function lessonStatements(
  userId: string,
  generationId: string,
  locale: Locale,
): Promise<ExportStatement[]> {
  const link = (await listCourseLinksForUser(userId, 500)).find(
    (l) => l.generationId === generationId && l.itemId,
  );
  const course = link ? await getCourse(userId, link.courseId) : null;
  const lesson = course?.data.activities.find((a) => a.id === link?.itemId && a.kind === "lesson");
  const m = getMessages(locale);
  return (lesson?.methods ?? []).flatMap((method) => {
    const name = getMethod(method.methodId)?.name[locale] ?? method.methodId;
    return (method.prompts ?? []).map((p) => ({
      text: p.text,
      answers: p.choices
        ? p.choices.map((c, i) => `${letterOf(i)}. ${c}`)
        : READINGS.map(
            (r) => `${m.lessonMode.live.colourName[r]}: ${p.words?.[r] ?? m.vote.choices[r]}`,
          ),
      notes: fmt(m.exportResult.statements.method, { name }),
    }));
  });
}
