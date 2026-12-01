/**
 * The build-up of one lesson as a time bar (new design, stuk 8): the methods that have minutes,
 * in order, and what is still open of the lesson length, or how far it runs over. Pure and
 * derived, never stored. A method without minutes stays out of the bar; the card lists it.
 */
import type { LessonMethod } from "./types";

export interface LessonTimeline {
  segments: { methodId: string; minutes: number }[];
  /** The minutes of all segments together. */
  planned: number;
  /** Minutes of the lesson length not yet given to a method. */
  open: number;
  /** Minutes the methods run over the lesson length. */
  over: number;
}

export function lessonTimeline(
  methods: LessonMethod[] | undefined,
  lessonMinutes?: number,
): LessonTimeline | null {
  const segments = (methods ?? []).flatMap((m) =>
    m.minutes ? [{ methodId: m.methodId, minutes: m.minutes }] : [],
  );
  if (segments.length === 0) return null;
  const planned = segments.reduce((n, s) => n + s.minutes, 0);
  const length = lessonMinutes ?? planned;
  return {
    segments,
    planned,
    open: Math.max(0, length - planned),
    over: Math.max(0, planned - length),
  };
}
