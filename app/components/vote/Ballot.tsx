/**
 * Live voting (BESLUIT-2026-12-08-1): the ballot on a student's phone. The statement, three
 * choices in words with their colour, the student's own vote, and the totals once the teacher
 * shows them. Presentational: the route (`routes/vote.tsx`) fetches and sends.
 */
import { READINGS, type Reading } from "~/lib/lessonMode/live";
import type { Counts } from "~/lib/vote/tally";
import { useT } from "~/lib/i18n/useT";
import { cn } from "~/lib/utils";
import { VOTE_COLOUR, VoteResults } from "./VoteResults";

/** How the last vote went, as the route heard it back. */
export type CastStatus = "ok" | "closed" | "full" | "failed";

export interface BallotProps {
  question: { id: string; text: string } | null;
  results: Counts | null;
  chosen: Reading | null;
  status: CastStatus | null;
  onChoose: (choice: Reading) => void;
}

export function Ballot({ question, results, chosen, status, onChoose }: BallotProps) {
  const m = useT().vote;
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
              <span aria-hidden className={cn("size-7 shrink-0 rounded-lg", VOTE_COLOUR[r])} />
              {m.choices[r]}
            </button>
          ))}
        </fieldset>
      )}
      {/* Always there, so a screen reader hears it when the vote lands or the statement goes. */}
      <p role="status" className="text-base text-slate-700">
        {message}
      </p>
      {results && <VoteResults results={results} />}
      <p className="text-sm text-slate-600">{m.anonymous}</p>
    </div>
  );
}
