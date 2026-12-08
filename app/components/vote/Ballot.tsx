/**
 * Live voting (BESLUIT-2026-12-08-1): the ballot on a student's phone. The statement, three
 * choices in words with their colour, the student's own vote, and the totals once the teacher
 * shows them. Presentational: the route (`routes/vote.tsx`) fetches and sends.
 */
import { useId } from "react";
import { READINGS, type Reading } from "~/lib/lessonMode/live";
import { fmt } from "~/lib/i18n/format";
import { useT } from "~/lib/i18n/useT";
import { cn } from "~/lib/utils";

/** How the last vote went, as the route heard it back. */
export type CastStatus = "ok" | "closed" | "full" | "failed";

export interface BallotProps {
  question: { id: string; text: string } | null;
  results: Record<Reading, number> | null;
  chosen: Reading | null;
  status: CastStatus | null;
  onChoose: (choice: Reading) => void;
}

const COLOUR: Record<Reading, string> = {
  green: "bg-green-600",
  mixed: "bg-amber-400",
  red: "bg-red-600",
};

export function Ballot({ question, results, chosen, status, onChoose }: BallotProps) {
  const m = useT().vote;
  const id = useId();
  const message =
    question === null ? m.wait : status === "ok" ? m.counted : status ? m[status] : "";
  return (
    <div className="grid gap-6">
      {question && (
        <fieldset className="grid gap-3">
          <legend className="mb-3 font-display text-2xl font-semibold leading-snug tracking-tight text-slate-900">
            {question.text}
          </legend>
          {READINGS.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={chosen === r}
              onClick={() => onChoose(r)}
              className={cn(
                "flex min-h-[64px] items-center gap-3 rounded-[16px] border-2 px-5 text-left text-lg font-semibold text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600",
                chosen === r
                  ? "border-slate-900 bg-slate-200"
                  : "border-slate-300 bg-white hover:bg-slate-100",
              )}
            >
              <span aria-hidden className={cn("size-7 shrink-0 rounded-lg", COLOUR[r])} />
              {m.choices[r]}
            </button>
          ))}
        </fieldset>
      )}
      {/* Always there, so a screen reader hears it when the vote lands or the statement goes. */}
      <p role="status" className="text-base text-slate-700">
        {message}
      </p>
      {results && <Results results={results} labelId={`${id}-results`} />}
      <p className="text-sm text-slate-600">{m.anonymous}</p>
    </div>
  );
}

function Results({ results, labelId }: { results: Record<Reading, number>; labelId: string }) {
  const m = useT().vote;
  const total = READINGS.reduce((n, r) => n + results[r], 0);
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);
  return (
    <section className="grid gap-3">
      <h2 id={labelId} className="font-display text-lg font-semibold text-slate-900">
        {m.results}
      </h2>
      <ul aria-labelledby={labelId} className="grid gap-3">
        {READINGS.map((r) => (
          <li key={r} className="grid gap-1">
            <span className="text-base text-slate-900">
              {fmt(m.resultsLine, { choice: m.choices[r], n: results[r], pct: pct(results[r]) })}
            </span>
            <span aria-hidden className="h-3 overflow-hidden rounded-full bg-slate-200">
              <span
                className={cn("block h-full rounded-full", COLOUR[r])}
                style={{ width: `${pct(results[r])}%` }}
              />
            </span>
          </li>
        ))}
      </ul>
      <p className="text-sm text-slate-600">
        {total === 1 ? m.totalOne : fmt(m.total, { n: total })}
      </p>
    </section>
  );
}
