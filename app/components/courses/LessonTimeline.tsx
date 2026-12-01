/**
 * The time bar of a closed lesson card (new design, stuk 8): the methods with minutes as
 * segments in proportion, and what is still open of the lesson. The bar itself is decoration;
 * the same facts are a list with text, read in order by a screen reader. From `sm` the labels
 * sit under their segment; on a narrow screen they wrap as a list with a colour dot.
 */
import type { CSSProperties } from "react";
import { lessonTimeline } from "~/lib/courses/timeline";
import type { Activity } from "~/lib/courses/types";
import { fmt } from "~/lib/i18n/format";
import { useT } from "~/lib/i18n/useT";
import { cn } from "~/lib/utils";
import { useMethodNames } from "./useMethodNames";

/** Segments take turns between evergreen and lime; "still open" is only an edge. */
const fill = (i: number) => (i % 2 === 0 ? "bg-violet-600" : "bg-lime-deep");
const OPEN = "bg-transparent ring-1 ring-inset ring-slate-400";

export function LessonTimeline({
  lesson,
  lessonMinutes,
}: {
  lesson: Activity;
  /** The schedule's lesson length; without it nothing is "still open". */
  lessonMinutes?: number;
}) {
  const t = useT();
  const c = t.courseTools.card;
  const names = useMethodNames();
  const line = lessonTimeline(lesson.methods, lessonMinutes);
  if (!line) return null;
  const minutes = (n: number) => fmt(t.courseDesign.methods.minutesShort, { n });
  const parts = [
    ...line.segments.map((s, i) => ({
      key: `${s.methodId}-${i}`,
      label: names.method(s.methodId),
      minutes: s.minutes,
      bar: fill(i),
      muted: false,
    })),
    ...(line.open > 0
      ? [{ key: "open", label: c.stillOpen, minutes: line.open, bar: OPEN, muted: true }]
      : []),
  ];
  const grow = (n: number) => ({ "--m": n }) as CSSProperties;
  return (
    <div className="mt-4">
      <div className="flex gap-1" aria-hidden>
        {parts.map((p) => (
          <span
            key={p.key}
            style={grow(p.minutes)}
            className={cn("h-1.5 min-w-1 grow-(--m) basis-0 rounded-full", p.bar)}
          />
        ))}
      </div>
      <ol
        aria-label={fmt(c.timeline, { title: lesson.title })}
        className="mt-2 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-xs sm:flex-nowrap sm:gap-x-1"
      >
        {parts.map((p) => (
          <li
            key={p.key}
            style={grow(p.minutes)}
            className="flex min-w-0 items-baseline gap-1.5 sm:grow-(--m) sm:basis-0 sm:flex-col sm:items-stretch sm:gap-0"
          >
            <span aria-hidden className={cn("size-2 shrink-0 rounded-full sm:hidden", p.bar)} />
            <span
              className={cn(
                "break-words hyphens-auto",
                p.muted ? "text-slate-600" : "text-slate-800",
              )}
            >
              {p.label}
            </span>
            <span className="text-slate-600 tabular-nums">{minutes(p.minutes)}</span>
          </li>
        ))}
      </ol>
      {line.over > 0 && (
        <p className="mt-2 text-xs font-semibold text-red-700">{fmt(c.over, { n: line.over })}</p>
      )}
    </div>
  );
}
