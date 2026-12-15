/**
 * Lesson mode, the run of one lesson (step L1): the phases come from the lesson's methods, the
 * clock and the notes live in the teacher's browser. Pure: no server, no AI, no student names.
 * The presenter screen gets only `screenOf`, never the notes.
 */
import { z } from "zod";
import type { Activity } from "~/lib/courses/types";
import {
  type ColourWords,
  emptyLive,
  type LiveAction,
  LiveSchema,
  type LiveState,
  liveReducer,
} from "./live";

/** The statements prepared with the lesson's methods, in their phases: the start of every run. */
function preparedLive(methods: NonNullable<Activity["methods"]>): LiveState {
  return methods.reduce(
    (s, m, phase) =>
      (m.prompts ?? []).reduce(
        (t, p) =>
          liveReducer(t, {
            type: "prompt",
            phase,
            text: p.text,
            choices: p.choices,
            words: p.words,
            kept: true,
          }),
        s,
      ),
    emptyLive(),
  );
}

export interface RunPhase {
  methodId: string;
  /** What it is about in this lesson, from the lesson's method. */
  note?: string;
  /** Planned minutes. */
  plan: number;
  /** Seconds used so far. */
  used: number;
}

export interface RunNote {
  /** 1, 2, 3 … in the order they were made. */
  id: number;
  /** Seconds into the lesson. */
  at: number;
  phase: number;
  text: string;
}

export interface LessonRun {
  stage: "ready" | "running" | "done";
  phases: RunPhase[];
  current: number;
  running: boolean;
  /** Seconds the lesson has run. */
  elapsed: number;
  /** The lesson length in minutes, when the schedule has one. */
  limit?: number;
  blank: boolean;
  /** The class sees the clock on the presenter screen; the teacher can take it off. */
  screenClock: boolean;
  notes: RunNote[];
  /** Statements on the screen and what the teacher saw (step L2). */
  live: LiveState;
  /** Who this time is for, e.g. "batch 1" (`label.ts`); none for an unlabelled run. */
  label?: string;
}

export type RunAction =
  | { type: "start" }
  | { type: "pause" }
  | { type: "tick"; seconds: number }
  | { type: "next" }
  | { type: "go"; index: number }
  | { type: "addMinutes"; minutes: number }
  | { type: "note"; text: string }
  | { type: "blank" }
  | { type: "screenClock" }
  | { type: "end" }
  | { type: "resume" }
  | LiveAction;

/** A method without minutes in a lesson without room left. */
const FALLBACK_MINUTES = 5;
export const NOTE_MAX = 300;

export function runFromLesson(
  lesson: Pick<Activity, "methods">,
  limit?: number,
  label?: string | null,
): LessonRun {
  const methods = lesson.methods ?? [];
  const planned = methods.reduce((n, m) => n + (m.minutes ?? 0), 0);
  const open = methods.filter((m) => m.minutes === undefined).length;
  const share =
    limit && open ? Math.max(FALLBACK_MINUTES, Math.floor((limit - planned) / open)) : 0;
  return {
    stage: "ready",
    phases: methods.map((m) => ({
      methodId: m.methodId,
      ...(m.note ? { note: m.note } : {}),
      plan: m.minutes ?? (share || FALLBACK_MINUTES),
      used: 0,
    })),
    current: 0,
    running: false,
    elapsed: 0,
    ...(limit ? { limit } : {}),
    blank: false,
    screenClock: true,
    notes: [],
    live: preparedLive(methods),
    ...(label ? { label } : {}),
  };
}

const withPhase = (r: LessonRun, f: (p: RunPhase) => RunPhase): LessonRun => ({
  ...r,
  phases: r.phases.map((p, i) => (i === r.current ? f(p) : p)),
});

export function runReducer(r: LessonRun, a: RunAction): LessonRun {
  switch (a.type) {
    case "start":
      return { ...r, stage: "running", running: true };
    case "pause":
      return r.stage === "running" ? { ...r, running: !r.running } : r;
    case "tick": {
      if (!r.running || a.seconds <= 0) return r;
      const s = a.seconds;
      return withPhase({ ...r, elapsed: r.elapsed + s }, (p) => ({ ...p, used: p.used + s }));
    }
    case "next":
      return { ...r, current: Math.min(r.current + 1, r.phases.length - 1) };
    case "go":
      return a.index >= 0 && a.index < r.phases.length ? { ...r, current: a.index } : r;
    case "addMinutes":
      return withPhase(r, (p) => ({ ...p, plan: Math.max(1, p.plan + a.minutes) }));
    case "note": {
      const text = a.text.trim().slice(0, NOTE_MAX);
      return text
        ? {
            ...r,
            notes: [
              ...r.notes,
              { id: (r.notes.at(-1)?.id ?? 0) + 1, at: r.elapsed, phase: r.current, text },
            ],
          }
        : r;
    }
    case "blank":
      return { ...r, blank: !r.blank };
    case "screenClock":
      return { ...r, screenClock: !r.screenClock };
    case "end":
      return { ...r, stage: "done", running: false, blank: false };
    case "resume":
      return { ...r, stage: "running", running: false };
    default:
      return { ...r, live: liveReducer(r.live, a) };
  }
}

/** Seconds left in a phase; negative when it runs over. */
export const leftOf = (p: RunPhase): number => p.plan * 60 - p.used;

/** When the lesson is expected to end, in seconds from its start. */
export function endsAt(r: LessonRun): number {
  return r.phases.slice(r.current).reduce((n, p) => n + Math.max(0, leftOf(p)), r.elapsed);
}

/** Seconds the lesson is expected to run over its length; 0 without a length. */
export const overBy = (r: LessonRun): number =>
  r.limit ? Math.max(0, endsAt(r) - r.limit * 60) : 0;

/** What the presenter screen shows: the phase and its clock. Never the teacher's notes. */
export interface ScreenState {
  current: number;
  left: number;
  running: boolean;
  blank: boolean;
  done: boolean;
  /** The statement on the screen, when it belongs to this phase. */
  prompt: string | null;
  /** Its own answers; none: the colours. */
  choices?: string[] | null;
  /** Its own words with the colours. */
  words?: ColourWords | null;
  /** The class sees the clock. */
  clock: boolean;
}

export function screenOf(r: LessonRun): ScreenState {
  const p = r.phases[r.current];
  const shown = r.live.prompts.find((x) => x.id === r.live.shown && x.phase === r.current);
  return {
    current: r.current,
    left: p ? leftOf(p) : 0,
    running: r.running,
    blank: r.blank,
    done: r.stage === "done",
    prompt: shown?.text ?? null,
    choices: shown?.choices ?? null,
    words: shown?.words ?? null,
    clock: r.screenClock,
  };
}

/** "4:05", or "+1:10" when over. */
export function clock(seconds: number): string {
  const s = Math.abs(Math.round(seconds));
  const t = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  return seconds < 0 ? `+${t}` : t;
}

const RunSchema = z.object({
  stage: z.enum(["ready", "running", "done"]),
  phases: z
    .array(
      z.object({
        methodId: z.string(),
        note: z.string().optional(),
        plan: z.number().int().min(1).max(600),
        used: z.number().min(0),
      }),
    )
    .max(20),
  current: z.number().int().min(0),
  running: z.boolean(),
  elapsed: z.number().min(0),
  limit: z.number().int().optional(),
  blank: z.boolean(),
  // A run kept before the clock could go off the screen shows it.
  screenClock: z.boolean().default(true),
  notes: z
    .array(
      z.object({
        id: z.number().int().min(1),
        at: z.number().min(0),
        phase: z.number().int().min(0),
        text: z.string().max(NOTE_MAX),
      }),
    )
    .max(200),
  // A run kept before step L2 has no live part yet.
  live: LiveSchema.optional(),
});

/**
 * A run saved in this browser, taken back only when it is a run of the same methods in the same
 * order as the lesson now has; anything else is `null` and the lesson starts fresh.
 */
export function parseRun(raw: unknown, fresh: LessonRun): LessonRun | null {
  const r = RunSchema.safeParse(raw);
  if (!r.success) return null;
  const same =
    r.data.phases.length === fresh.phases.length &&
    r.data.phases.every((p, i) => p.methodId === fresh.phases[i]?.methodId) &&
    r.data.current < r.data.phases.length;
  // Zod types an optional field as `| undefined`; the parsed data has none of those.
  // The label is the address's: a run is kept under its label's key.
  const { label } = fresh;
  return same
    ? ({ ...r.data, live: r.data.live ?? emptyLive(), ...(label ? { label } : {}) } as LessonRun)
    : null;
}
