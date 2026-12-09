/**
 * Live voting on statements (BESLUIT-2026-12-08-1): the rooms a teacher opens during a lesson
 * and anonymous students vote in, by a short code.
 *
 * Only in memory, on purpose: nothing a student does is written to a database or a log. A room
 * knows its teacher, the statement asked now, and per voter (a random id the student's browser
 * made up, no name, no address) their choice for that statement; a new statement forgets them.
 * The teacher keeps the totals with the lesson if they want to; the room itself expires.
 *
 * One deployment serves its institutions from one process (`rateLimit.server.ts`), so process
 * memory is sound; the rooms are kept per institution (`roomsOfTenant`), like any state that
 * holds data from a request.
 */
import { newVoteCode } from "~/lib/vote/code";
import { choiceKeys } from "~/lib/vote/choices";
import type { Tally } from "~/lib/vote/tally";
import { currentTenant } from "./tenants.server";

/** A room nobody teaches from for this long is gone (students voting do not keep it). */
export const ROOM_IDLE_MS = 3 * 60 * 60_000;

export interface Question {
  /** The teacher page's id for this statement and round, e.g. `3:1`. */
  id: string;
  text: string;
  /** Own answers; none: the colours. */
  choices?: string[];
  /** Own words with the colours. */
  words?: { green?: string; mixed?: string; red?: string };
}

/** What the teacher sees. */
export interface RoomView {
  code: string;
  question: Question | null;
  revealed: boolean;
  counts: Tally;
}

/** What a student sees: the statement, and the totals only once the teacher shows them. */
export interface Ballot {
  question: Question | null;
  results: Tally | null;
}

export type CastResult = "ok" | "closed" | "unknown" | "full" | "invalid";

interface Room {
  code: string;
  ownerId: string;
  key: string;
  question: Question | null;
  revealed: boolean;
  votes: Map<string, string>;
  touched: number;
}

export interface VoteRooms {
  open(ownerId: string, key: string): RoomView;
  ask(ownerId: string, code: string, question: Question): RoomView | null;
  stop(ownerId: string, code: string): RoomView | null;
  reveal(ownerId: string, code: string, on: boolean): RoomView | null;
  view(ownerId: string, code: string): RoomView | null;
  close(ownerId: string, code: string): void;
  ballot(code: string): Ballot | null;
  cast(code: string, vote: { question: string; voter: string; choice: string }): CastResult;
}

export interface VoteRoomsOptions {
  now?: () => number;
  maxVoters?: number;
  maxRoomsPerTeacher?: number;
  maxRooms?: number;
}

function countsOf(r: Room): Tally {
  const counts: Tally = Object.fromEntries(choiceKeys(r.question?.choices).map((k) => [k, 0]));
  for (const choice of r.votes.values())
    if (choice in counts) counts[choice] = (counts[choice] ?? 0) + 1;
  return counts;
}

const viewOf = (r: Room): RoomView => ({
  code: r.code,
  question: r.question,
  revealed: r.revealed,
  counts: countsOf(r),
});

export function createVoteRooms(opts: VoteRoomsOptions = {}): VoteRooms {
  const now = opts.now ?? (() => Date.now());
  const maxVoters = opts.maxVoters ?? 500;
  const maxRoomsPerTeacher = opts.maxRoomsPerTeacher ?? 5;
  const maxRooms = opts.maxRooms ?? 2_000;
  const rooms = new Map<string, Room>();

  const sweep = () => {
    const cutoff = now() - ROOM_IDLE_MS;
    for (const [code, r] of rooms) if (r.touched <= cutoff) rooms.delete(code);
  };

  const live = (code: string): Room | null => {
    sweep();
    return rooms.get(code) ?? null;
  };

  /** The caller's own room, touched; null for anyone else's or an unknown code. */
  const own = (ownerId: string, code: string): Room | null => {
    const r = live(code);
    if (!r || r.ownerId !== ownerId) return null;
    r.touched = now();
    return r;
  };

  const dropOldest = (rs: Room[]) => {
    const oldest = rs.reduce((a, b) => (b.touched < a.touched ? b : a));
    rooms.delete(oldest.code);
  };

  const freshCode = (): string => {
    for (;;) {
      const code = newVoteCode();
      if (!rooms.has(code)) return code;
    }
  };

  return {
    open(ownerId, key) {
      sweep();
      const mine = [...rooms.values()].filter((r) => r.ownerId === ownerId);
      const same = mine.find((r) => r.key === key);
      if (same) {
        same.touched = now();
        return viewOf(same);
      }
      if (mine.length >= maxRoomsPerTeacher) dropOldest(mine);
      if (rooms.size >= maxRooms) dropOldest([...rooms.values()]);
      const room: Room = {
        code: freshCode(),
        ownerId,
        key,
        question: null,
        revealed: false,
        votes: new Map(),
        touched: now(),
      };
      rooms.set(room.code, room);
      return viewOf(room);
    },
    ask(ownerId, code, question) {
      const r = own(ownerId, code);
      if (!r) return null;
      if (r.question?.id !== question.id) {
        r.votes = new Map();
        r.revealed = false;
      }
      r.question = question;
      return viewOf(r);
    },
    stop(ownerId, code) {
      const r = own(ownerId, code);
      if (!r) return null;
      r.question = null;
      r.votes = new Map();
      r.revealed = false;
      return viewOf(r);
    },
    reveal(ownerId, code, on) {
      const r = own(ownerId, code);
      if (!r) return null;
      r.revealed = on;
      return viewOf(r);
    },
    view(ownerId, code) {
      const r = own(ownerId, code);
      return r ? viewOf(r) : null;
    },
    close(ownerId, code) {
      if (own(ownerId, code)) rooms.delete(code);
    },
    ballot(code) {
      const r = live(code);
      if (!r) return null;
      return { question: r.question, results: r.revealed ? countsOf(r) : null };
    },
    cast(code, { question, voter, choice }) {
      const r = live(code);
      if (!r) return "unknown";
      if (r.question?.id !== question) return "closed";
      if (!choiceKeys(r.question.choices).includes(choice)) return "invalid";
      if (!r.votes.has(voter) && r.votes.size >= maxVoters) return "full";
      r.votes.set(voter, choice);
      return "ok";
    },
  };
}

const perTenant = new Map<string, VoteRooms>();

/** The voting rooms of the institution this request runs for. */
export function roomsOfTenant(): VoteRooms {
  const id = currentTenant().id;
  let rooms = perTenant.get(id);
  if (!rooms) {
    rooms = createVoteRooms();
    perTenant.set(id, rooms);
  }
  return rooms;
}
