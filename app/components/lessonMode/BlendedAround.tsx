/**
 * Lesson mode for a blended lesson: what students did before the lesson (preparation), and what
 * they do after it (follow-up), from the lesson card. Only for the teacher; the presenter
 * screen does not show it.
 */
import { useId } from "react";
import { Card } from "~/components/ui";
import { useMethodNames } from "~/components/courses/useMethodNames";
import type { BlendedPart, BlendedPartId } from "~/lib/courses/types";
import { fmt } from "~/lib/i18n/format";
import { useT } from "~/lib/i18n/useT";

export function BlendedAround({ part, of }: { part: BlendedPartId; of?: BlendedPart }) {
  const t = useT();
  const b = t.courseBlended.teach;
  const names = useMethodNames();
  const id = useId();
  const methods = of?.methods ?? [];
  if (methods.length === 0) return null;
  const heading = part === "prepare" ? b.prepare : b.followUp;
  return (
    <Card className="mt-6 p-6 sm:p-7">
      <section aria-labelledby={`${id}-heading`}>
        <h2
          id={`${id}-heading`}
          className="font-display text-lg font-semibold tracking-tight text-slate-900"
        >
          {heading}
        </h2>
        {of?.place && (
          <p className="mt-1 text-sm text-slate-700">{t.courseTools.card.places[of.place]}</p>
        )}
        <ul className="mt-3 grid list-none gap-2 p-0">
          {methods.map((m) => (
            <li
              key={m.methodId}
              className="flex flex-wrap gap-x-3 rounded-[14px] bg-slate-100 px-4 py-3 text-sm"
            >
              <span className="font-medium text-slate-800">{names.method(m.methodId)}</span>
              {m.note && <span className="text-slate-600">{m.note}</span>}
              {m.minutes !== undefined && (
                <span className="ml-auto text-slate-600">
                  {fmt(t.lessonMode.minutes, { n: m.minutes })}
                </span>
              )}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-slate-700">
          {part === "prepare" ? b.prepareHint : b.followUpHint}
        </p>
      </section>
    </Card>
  );
}
