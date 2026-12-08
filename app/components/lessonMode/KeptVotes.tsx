/**
 * What a class voted on a statement, as kept with the lesson (BESLUIT-2026-12-08-1): the share
 * that agreed and how many voted, per round. Words only; the teacher compares, nothing changes.
 */
import type { LessonLook } from "~/lib/lessonMode/look";
import { letterOf } from "~/lib/vote/choices";
import { type Counts, totalOf } from "~/lib/vote/tally";
import { fmt } from "~/lib/i18n/format";
import { useLocale, useT } from "~/lib/i18n/useT";

type Statement = LessonLook["statements"][number];

/** The statements the class voted on. */
export const votedOn = (look: LessonLook) =>
  look.statements.filter((s) => s.votes?.first || s.votes?.again || s.tally);

/** "1 december", in the teacher's language. */
export function useDay() {
  const locale = useLocale();
  return (at: string) =>
    new Date(at).toLocaleDateString(locale === "nl" ? "nl-NL" : "en-GB", {
      day: "numeric",
      month: "long",
    });
}

export function KeptVotes({ statements, labelId }: { statements: Statement[]; labelId: string }) {
  const t = useT();
  const m = t.lessonLabel;
  /** Own answers: each with its letter and votes, then how many voted. */
  const tallyLine = (choices: string[], tally: number[]) => {
    const n = tally.reduce((a, b) => a + b, 0);
    const each = choices.map((c, i) => `${letterOf(i)}. ${c}: ${tally[i] ?? 0}`).join(" · ");
    return `${each}, ${n === 1 ? t.vote.totalOne : fmt(t.vote.total, { n })}`;
  };
  const line = (c: Counts) => {
    const n = totalOf(c);
    return fmt(n === 1 ? m.votesOne : m.votes, { pct: n ? Math.round((c.green / n) * 100) : 0, n });
  };
  return (
    <ul aria-labelledby={labelId} className="mt-1 grid gap-1 text-sm text-slate-700">
      {statements
        .map((s, place) => ({ s, key: `${place}:${s.text}` }))
        .map(({ s, key }) => {
          const { first, again } = s.votes ?? {};
          const text =
            s.choices && s.tally
              ? tallyLine(s.choices, s.tally)
              : first && again
                ? fmt(m.votesAgain, { first: line(first), again: line(again) })
                : line((first ?? again) as Counts);
          return (
            // Kept statements never change order: the place is part of the key.
            <li key={key}>
              {s.text} <span className="text-slate-600">({text})</span>
            </li>
          );
        })}
    </ul>
  );
}
