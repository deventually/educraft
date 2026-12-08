/**
 * Live voting (BESLUIT-2026-12-08-1): the totals of a statement in words, with a bar per choice
 * that only repeats them. On a student's phone and, larger, on the presenter screen.
 */
import { useId } from "react";
import { READINGS, type Reading } from "~/lib/lessonMode/live";
import { type Counts, totalOf } from "~/lib/vote/tally";
import { fmt } from "~/lib/i18n/format";
import { useT } from "~/lib/i18n/useT";
import { cn } from "~/lib/utils";

export const VOTE_COLOUR: Record<Reading, string> = {
  green: "bg-green-600",
  mixed: "bg-amber-400",
  red: "bg-red-600",
};

export function VoteResults({ results, big = false }: { results: Counts; big?: boolean }) {
  const m = useT().vote;
  const id = useId();
  const total = totalOf(results);
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);
  return (
    <section className={cn("grid", big ? "gap-5" : "gap-3")}>
      <h2
        id={id}
        className={cn(
          "font-display font-semibold text-slate-900",
          big ? "text-2xl sm:text-3xl" : "text-lg",
        )}
      >
        {m.results}
      </h2>
      <ul aria-labelledby={id} className={cn("grid", big ? "gap-4" : "gap-3")}>
        {READINGS.map((r) => (
          <li key={r} className="grid gap-1">
            <span className={cn("text-slate-900", big ? "text-xl sm:text-2xl" : "text-base")}>
              {fmt(m.resultsLine, { choice: m.choices[r], n: results[r], pct: pct(results[r]) })}
            </span>
            <span
              aria-hidden
              className={cn("overflow-hidden rounded-full bg-slate-200", big ? "h-6" : "h-3")}
            >
              <span
                className={cn("block h-full rounded-full", VOTE_COLOUR[r])}
                style={{ width: `${pct(results[r])}%` }}
              />
            </span>
          </li>
        ))}
      </ul>
      <p className={cn("text-slate-600", big ? "text-lg" : "text-sm")}>
        {total === 1 ? m.totalOne : fmt(m.total, { n: total })}
      </p>
    </section>
  );
}
