/**
 * Lesson mode, live methods (step L2): statements or questions the teacher puts on the
 * presenter screen, and what they saw when students held up a colour (green, orange, red, for
 * example on their own phone). Students are not connected to LimeOnIt: the teacher records one
 * reading for the class, never an answer of a student. Pure, no AI.
 */
import { z } from "zod";
import { CHOICE_MAX, CHOICES_MAX } from "~/lib/vote/choices";
import { READINGS, type Reading } from "~/lib/vote/readings";
import type { Counts } from "~/lib/vote/tally";
import { type ColourWords, WordsSchema } from "~/lib/vote/words";

export { READINGS, type Reading } from "~/lib/vote/readings";
export type { ColourWords } from "~/lib/vote/words";

export interface Prompt {
  id: number;
  /** The phase it belongs to. */
  phase: number;
  text: string;
  /** What the teacher saw the first time. */
  first?: Reading;
  /** What the teacher saw after the class discussed it or after a new explanation. */
  again?: Reading;
  /** The class's live votes per round (BESLUIT-2026-12-08-1): totals only, never who. */
  votes?: { first?: Counts; again?: Counts };
  /** The teacher's own answers ("Ja / Nee"); none: the colours, the default. */
  choices?: string[];
  /** The class's live votes per own answer, by place: totals only. */
  tally?: number[];
  /** Own words with the colours ("Klopt"); a colour without one keeps its standard words. */
  words?: ColourWords;
  /** Part of the lesson's design: there every next time. Absent: for this time only. */
  kept?: boolean;
}

export interface LiveState {
  prompts: Prompt[];
  /** The statement on the presenter screen now. */
  shown: number | null;
  /** The id the next statement gets. */
  next: number;
}

export type LiveAction =
  | {
      type: "prompt";
      phase: number;
      text: string;
      choices?: string[] | null;
      words?: ColourWords | null;
      kept?: boolean;
    }
  | { type: "kept"; id: number }
  | { type: "drop"; id: number }
  | { type: "show"; id: number | null }
  | { type: "read"; id: number; round: 1 | 2; value: Reading }
  | { type: "votes"; id: number; round: 1 | 2; counts: Counts }
  | { type: "tally"; id: number; tally: number[] };

export const PROMPT_MAX = 300;
const PROMPTS_MAX = 60;
/** Statements prepared with one phase of a lesson. */
export const PREPARED_MAX = 20;

export const emptyLive = (): LiveState => ({ prompts: [], shown: null, next: 1 });

export function liveReducer(s: LiveState, a: LiveAction): LiveState {
  switch (a.type) {
    case "prompt": {
      const text = a.text.trim().slice(0, PROMPT_MAX);
      if (!text || s.prompts.length >= PROMPTS_MAX) return s;
      return {
        ...s,
        prompts: [
          ...s.prompts,
          {
            id: s.next,
            phase: a.phase,
            text,
            ...(a.choices ? { choices: a.choices } : {}),
            ...(a.words && Object.keys(a.words).length ? { words: a.words } : {}),
            ...(a.kept ? { kept: true } : {}),
          },
        ],
        next: s.next + 1,
      };
    }
    case "drop":
      return {
        ...s,
        prompts: s.prompts.filter((p) => p.id !== a.id),
        shown: s.shown === a.id ? null : s.shown,
      };
    case "show":
      return a.id === null || s.prompts.some((p) => p.id === a.id) ? { ...s, shown: a.id } : s;
    case "read":
      return {
        ...s,
        prompts: s.prompts.map((p) =>
          p.id === a.id ? { ...p, [a.round === 1 ? "first" : "again"]: a.value } : p,
        ),
      };
    case "kept":
      return {
        ...s,
        prompts: s.prompts.map((p) => (p.id === a.id ? { ...p, kept: true } : p)),
      };
    case "tally":
      return {
        ...s,
        prompts: s.prompts.map((p) => (p.id === a.id ? { ...p, tally: a.tally } : p)),
      };
    case "votes":
      return {
        ...s,
        prompts: s.prompts.map((p) =>
          p.id === a.id
            ? { ...p, votes: { ...p.votes, [a.round === 1 ? "first" : "again"]: a.counts } }
            : p,
        ),
      };
  }
}

export type Advice = "next" | "discuss" | "explain" | "followUp";

/**
 * What the app suggests after a reading; the teacher decides. Mixed: let students discuss it
 * with a neighbour and show the colours again. Mostly red: explain it again first. Still red
 * after that: come back to it in a later lesson.
 */
export function adviceOf(p: Prompt): Advice | null {
  if (p.again) return p.again === "red" ? "followUp" : "next";
  if (!p.first) return null;
  return p.first === "green" ? "next" : p.first === "mixed" ? "discuss" : "explain";
}

const ReadingSchema = z.enum(READINGS);
const Tally = z.number().int().min(0).max(10_000);
const CountsSchema = z.object({ green: Tally, mixed: Tally, red: Tally }).strict();
/** The kept totals of a statement, per round. */
export const VotesSchema = z
  .object({ first: CountsSchema.optional(), again: CountsSchema.optional() })
  .strict();
/** A statement's own answers, and the kept totals per answer. */
export const ChoicesSchema = z.array(z.string().min(1).max(CHOICE_MAX)).min(2).max(CHOICES_MAX);
export const TallySchema = z.array(Tally).max(CHOICES_MAX);

/** A statement kept with the lesson's design: its words and own answers, never a reading. */
export const PreparedPromptSchema = z.object({
  text: z.string().trim().min(1).max(PROMPT_MAX),
  choices: ChoicesSchema.optional(),
  words: WordsSchema.optional(),
});
export const LiveSchema = z.object({
  prompts: z
    .array(
      z.object({
        id: z.number().int().min(1),
        phase: z.number().int().min(0),
        text: z.string().min(1).max(PROMPT_MAX),
        first: ReadingSchema.optional(),
        again: ReadingSchema.optional(),
        votes: VotesSchema.optional(),
        choices: ChoicesSchema.optional(),
        tally: TallySchema.optional(),
        words: WordsSchema.optional(),
        kept: z.boolean().optional(),
      }),
    )
    .max(PROMPTS_MAX),
  shown: z.number().int().nullable(),
  next: z.number().int().min(1),
});
