/**
 * Live voting on the presenter screen (BESLUIT-2026-12-08-1): beside the statement, the QR, the
 * address and the code to vote with, and how many voted so far. The totals themselves appear
 * only once the teacher puts them on the screen.
 */
import { useEffect, useState } from "react";
import { letterOf } from "~/lib/vote/choices";
import { fmt } from "~/lib/i18n/format";
import { useT } from "~/lib/i18n/useT";
import { openChannel } from "./useLessonRun";
import { type ScreenVote, type VoteMessage, voteChannel } from "./useLiveVote";

/** What the teacher page says of the vote, for the statement on the screen now. */
export function useHeardVote(key: string): ScreenVote | null {
  const [vote, setVote] = useState<ScreenVote | null>(null);
  useEffect(() => {
    const c = openChannel(voteChannel(key));
    if (!c) return;
    c.onmessage = (e: MessageEvent<VoteMessage>) => {
      if (e.data?.type === "vote") setVote(e.data.vote);
    };
    c.postMessage({ type: "hello" } satisfies VoteMessage);
    return () => c.close();
  }, [key]);
  return vote?.question ? vote : null;
}

export function ScreenVoteCard({ vote }: { vote: ScreenVote }) {
  const t = useT().vote;
  const address = `${new URL(vote.url).host}/vote`;
  return (
    <div className="flex w-[min(100%,20rem)] flex-col items-center gap-3 rounded-[24px] bg-white p-6 text-center text-slate-900">
      <h2 className="font-display text-2xl font-semibold">{t.screen.scan}</h2>
      <img src={vote.qr} alt={t.screen.qrAlt} width={240} height={240} className="size-60" />
      <p className="text-lg">{fmt(t.screen.how, { address })}</p>
      <p className="font-display text-5xl font-semibold tracking-[0.15em] tabular-nums">
        {vote.code}
      </p>
      <p className="text-lg text-slate-700">
        {vote.total === 1 ? t.totalOne : fmt(t.total, { n: vote.total })}
      </p>
    </div>
  );
}

/** A statement's own answers on the presenter screen, each with its letter. */
export function AnswerList({ choices }: { choices: string[] }) {
  return (
    <ol className="grid gap-3 text-2xl sm:text-3xl">
      {choices.map((c, i) => (
        <li key={letterOf(i)} className="flex items-center gap-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white font-semibold text-slate-900">
            {letterOf(i)}
          </span>
          {c}
        </li>
      ))}
    </ol>
  );
}
