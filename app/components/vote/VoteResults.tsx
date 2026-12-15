/**
 * Live voting (BESLUIT-2026-12-08-1): the totals of a statement in words, with a bar per answer
 * that only repeats them. On a student's phone and, larger, on the presenter screen.
 */
import { useId } from "react";
import type { ColourWords } from "~/lib/lessonMode/live";
import { type Tally, totalOf } from "~/lib/vote/tally";
import { fmt } from "~/lib/i18n/format";
import { useT } from "~/lib/i18n/useT";
import { cn } from "~/lib/utils";
import { answersOf } from "./answers";

export function VoteResults({
  results,
  choices,
  words,
  big = false,
}: {
  results: Tally;
  choices?: readonly string[] | null;
  /** A statement's own words with the colours. */
  words?: ColourWords | null;
  big?: boolean;
}) {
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
        {answersOf(choices, m, words).map((a) => {
          const n = results[a.key] ?? 0;
          return (
            <li key={a.key} className="grid gap-1">
              <span className={cn("text-slate-900", big ? "text-xl sm:text-2xl" : "text-base")}>
                {fmt(m.resultsLine, {
                  choice: a.letter ? `${a.letter}. ${a.label}` : a.label,
                  n,
                  pct: pct(n),
                })}
              </span>
              <span
                aria-hidden
                className={cn("overflow-hidden rounded-full bg-slate-200", big ? "h-6" : "h-3")}
              >
                <span
                  className={cn("block h-full rounded-full", a.colour ?? "bg-violet-700")}
                  style={{ width: `${pct(n)}%` }}
                />
              </span>
            </li>
          );
        })}
      </ul>
      <p className={cn("text-slate-600", big ? "text-lg" : "text-sm")}>
        {total === 1 ? m.totalOne : fmt(m.total, { n: total })}
      </p>
    </section>
  );
}
