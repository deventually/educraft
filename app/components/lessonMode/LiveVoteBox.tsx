/**
 * Live voting in lesson mode (BESLUIT-2026-12-08-1), under the statement on the screen: the code
 * the class votes with, what they voted (only the teacher sees it, until they put it on the
 * screen), the reading the votes suggest, and a second round after a mixed or red first one.
 */
import { useToast } from "~/components/Toast";
import { Button } from "~/components/ui";
import { answersOf } from "~/components/vote/answers";
import type { Prompt } from "~/lib/lessonMode/live";
import type { RunAction } from "~/lib/lessonMode/run";
import { coloursOf, readingOf, totalOf } from "~/lib/vote/tally";
import { fmt } from "~/lib/i18n/format";
import { useT } from "~/lib/i18n/useT";
import type { RoomLink, VoteView } from "./useLiveVote";

export function LiveVoteBox({
  prompt,
  room,
  view,
  failed,
  round,
  reveal,
  again,
  dispatch,
}: {
  prompt: Prompt;
  room: RoomLink | null;
  view: VoteView | null;
  failed: boolean;
  round: 1 | 2;
  reveal: (on: boolean) => void;
  again: (id: number) => void;
  dispatch: (a: RunAction) => void;
}) {
  const t = useT();
  const m = t.vote.teacher;
  const { showToast } = useToast();
  if (failed && !view) return <p className="text-[15px] text-slate-700">{m.failed}</p>;
  if (!room || !view) return null;
  const total = totalOf(view.counts);
  // Advice and a second round are about the colours ("do they get it"); own answers only count.
  const colours = prompt.choices ? null : coloursOf(view.counts);
  const suggested = colours ? readingOf(colours) : null;
  const canAgain =
    colours !== null && round === 1 && (prompt.first === "mixed" || prompt.first === "red");
  return (
    <div className="flex flex-col gap-3 rounded-[14px] border border-slate-300 bg-white px-4 py-3.5">
      <p className="text-sm font-semibold text-slate-900">{fmt(m.code, { code: room.code })}</p>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[15px] text-slate-800">
        {answersOf(prompt.choices, t.vote, prompt.words).map((a) => (
          <li key={a.key}>
            {fmt(m.count, {
              choice: a.letter ? `${a.letter}. ${a.label}` : a.label,
              n: view.counts[a.key] ?? 0,
            })}
          </li>
        ))}
        <li className="text-slate-600">
          {total === 1 ? t.vote.totalOne : fmt(t.vote.total, { n: total })}
        </li>
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          aria-pressed={view.revealed}
          onClick={() => {
            reveal(!view.revealed);
            showToast({ variant: "info", message: view.revealed ? m.hidden : m.revealed });
          }}
        >
          {view.revealed ? m.hide : m.reveal}
        </Button>
        {suggested && (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => {
              dispatch({ type: "read", id: prompt.id, round, value: suggested });
              showToast({ variant: "success", message: m.taken });
            }}
          >
            {fmt(m.take, { reading: t.lessonMode.live.readings[suggested] })}
          </Button>
        )}
        {canAgain && (
          <Button type="button" size="sm" variant="secondary" onClick={() => again(prompt.id)}>
            {m.again}
          </Button>
        )}
      </div>
    </div>
  );
}
