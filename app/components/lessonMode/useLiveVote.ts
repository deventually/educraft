/**
 * Live voting in lesson mode (BESLUIT-2026-12-08-1): the teacher page's side of a voting room.
 * The room opens with the first statement on the screen, follows the statement on the screen (a new statement or a
 * second round starts counting afresh), reads the totals every two seconds while a statement is
 * up, and closes when the lesson's statements go away. The presenter screen hears the code, the
 * QR and, once shown, the totals over a channel of its own (`voteChannel`).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { Prompt } from "~/lib/lessonMode/live";
import { choiceKeys } from "~/lib/vote/choices";
import type { ColourWords } from "~/lib/lessonMode/live";
import { type Counts, coloursOf, type Tally, totalOf } from "~/lib/vote/tally";
import { openChannel } from "./useLessonRun";

export interface RoomLink {
  code: string;
  url: string;
  qr: string;
}

export interface VoteView {
  question: { id: string; text: string; choices?: string[]; words?: ColourWords } | null;
  revealed: boolean;
  counts: Tally;
}

/** What the presenter screen hears: how to vote and, once shown, the totals. */
export interface ScreenVote {
  code: string;
  url: string;
  qr: string;
  /** The question id the totals are for. */
  question: string | null;
  total: number;
  results: Tally | null;
}

export type VoteMessage = { type: "vote"; vote: ScreenVote | null } | { type: "hello" };

export const voteChannel = (key: string) => `${key}:vote`;

const POLL_MS = 2_000;

async function send(body: unknown): Promise<unknown> {
  const res = await fetch("/api/votes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

/**
 * `asked`: the statement on the screen now (`id` holds its round), or null. `key`: this run of
 * the lesson; the room is the teacher's own.
 */
function useLiveVote(
  key: string,
  asked: { id: string; text: string; choices?: string[]; words?: ColourWords } | null,
) {
  const [room, setRoom] = useState<RoomLink | null>(null);
  const [view, setView] = useState<VoteView | null>(null);
  const [failed, setFailed] = useState(false);

  // The room opens with the first statement on the screen, and stays for the rest of the run.
  const [wanted, setWanted] = useState(false);
  if (asked && !wanted) setWanted(true);
  useEffect(() => {
    if (!wanted) return;
    let gone = false;
    let code: string | null = null;
    send({ intent: "open", key })
      .then((r) => {
        const { code: c, url, qr } = r as RoomLink;
        code = c;
        if (gone) send({ intent: "close", code: c }).catch(() => {});
        else setRoom({ code: c, url, qr });
      })
      .catch(() => setFailed(true));
    return () => {
      gone = true;
      if (code) {
        // Leaving the lesson's statements closes the room; keepalive lets it outlive the page.
        fetch("/api/votes", {
          method: "POST",
          keepalive: true,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ intent: "close", code }),
        }).catch(() => {});
      }
      setRoom(null);
      setView(null);
    };
  }, [key, wanted]);

  const code = room?.code;
  const askedId = asked?.id ?? null;
  const askedText = asked?.text ?? null;
  const askedChoices = asked?.choices?.join("\n") ?? null;
  // A string, so a new object with the same words does not ask again.
  const askedWords = asked?.words ? JSON.stringify(asked.words) : null;
  useEffect(() => {
    if (!code) return;
    const body =
      askedId && askedText
        ? {
            intent: "ask",
            code,
            question: {
              id: askedId,
              text: askedText,
              ...(askedChoices ? { choices: askedChoices.split("\n") } : {}),
              ...(askedWords ? { words: JSON.parse(askedWords) as ColourWords } : {}),
            },
          }
        : { intent: "stop", code };
    send(body)
      .then((v) => {
        setView(v as VoteView);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, [code, askedId, askedText, askedChoices, askedWords]);

  useEffect(() => {
    if (!code || !askedId) return;
    const id = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      fetch(`/api/votes?code=${code}`)
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((v) => setView(v as VoteView))
        .catch(() => setFailed(true));
    }, POLL_MS);
    return () => clearInterval(id);
  }, [code, askedId]);

  const reveal = useCallback(
    (on: boolean) => {
      if (!code) return;
      send({ intent: "reveal", code, on })
        .then((v) => setView(v as VoteView))
        .catch(() => setFailed(true));
    },
    [code],
  );

  // Only the totals of the statement asked now count; an answer for an earlier one is stale.
  const current = view && askedId && view.question?.id === askedId ? view : null;
  const screen: ScreenVote | null = room
    ? {
        ...room,
        question: current ? askedId : null,
        total: current ? Object.values(current.counts).reduce((a, b) => a + b, 0) : 0,
        results: current?.revealed ? current.counts : null,
      }
    : null;
  useScreenVote(key, screen);

  return { room, view: current, failed, reveal };
}

/** Tells the presenter screen what it shows of the vote, and answers a screen that opens. */
function useScreenVote(key: string, vote: ScreenVote | null) {
  const latest = useRef(vote);
  latest.current = vote;
  const channel = useRef<BroadcastChannel | null>(null);
  useEffect(() => {
    const c = openChannel(voteChannel(key));
    channel.current = c;
    if (!c) return;
    c.onmessage = (e: MessageEvent<VoteMessage>) => {
      if (e.data?.type === "hello") c.postMessage({ type: "vote", vote: latest.current });
    };
    return () => {
      c.postMessage({ type: "vote", vote: null } satisfies VoteMessage);
      c.close();
      channel.current = null;
    };
  }, [key]);
  const message = JSON.stringify(vote);
  useEffect(() => {
    channel.current?.postMessage({
      type: "vote",
      vote: JSON.parse(message) as ScreenVote | null,
    } satisfies VoteMessage);
  }, [message]);
}

/**
 * The vote of a running lesson: the statement asked is the one on the screen in this phase, in
 * its first round, or its second once the teacher asks again.
 */
export function useLessonVote(
  key: string,
  run: { current: number; live: { shown: number | null; prompts: Prompt[] } },
  dispatch: (
    a:
      | { type: "votes"; id: number; round: 1 | 2; counts: Counts }
      | { type: "tally"; id: number; tally: number[] },
  ) => void,
) {
  const [rounds, setRounds] = useState<Record<number, 2>>({});
  const p = run.live.prompts.find((x) => x.id === run.live.shown && x.phase === run.current);
  const round: 1 | 2 = p ? (rounds[p.id] ?? 1) : 1;
  const vote = useLiveVote(
    key,
    p
      ? {
          id: `${p.id}:${round}`,
          text: p.text,
          ...(p.choices ? { choices: p.choices } : {}),
          ...(p.words ? { words: p.words } : {}),
        }
      : null,
  );
  const again = useCallback((id: number) => setRounds((r) => ({ ...r, [id]: 2 })), []);

  // The totals go with the statement in the run, so they are kept with the lesson; only a change.
  // Colours per round; own answers by place.
  const counts = vote.view && totalOf(vote.view.counts) ? vote.view.counts : null;
  const now = counts
    ? JSON.stringify(
        p?.choices ? choiceKeys(p.choices).map((k) => counts[k] ?? 0) : coloursOf(counts),
      )
    : null;
  const kept = p?.choices ? p.tally : p?.votes?.[round === 1 ? "first" : "again"];
  const keptJson = kept ? JSON.stringify(kept) : null;
  const id = p?.id;
  const own = Boolean(p?.choices);
  useEffect(() => {
    if (id === undefined || !now || now === "null" || now === keptJson) return;
    if (own) dispatch({ type: "tally", id, tally: JSON.parse(now) as number[] });
    else dispatch({ type: "votes", id, round, counts: JSON.parse(now) as Counts });
  }, [id, round, now, keptJson, own, dispatch]);
  return { ...vote, promptId: p?.id ?? null, round, again };
}

export type LessonVote = ReturnType<typeof useLessonVote>;
