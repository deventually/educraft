/**
 * Live voting (BESLUIT-2026-12-08-1): from the class's votes to the reading the teacher records
 * in lesson mode. Advice only: the teacher takes it over with a tap, or picks another.
 */
import { READINGS, type Reading } from "~/lib/lessonMode/live";

export type Counts = Record<Reading, number>;

/** Votes per answer: the colours, or the places of a statement's own answers ("0", "1", …). */
export type Tally = Record<string, number>;

export const totalOf = (c: Tally): number => Object.values(c).reduce((n, v) => n + v, 0);

/** The colours' totals, or null for a tally of own answers. */
export const coloursOf = (t: Tally): Counts | null =>
  READINGS.every((r) => r in t) ? (t as Counts) : null;

/** Seven in ten agreeing reads as mostly green, half or more not getting it as mostly red. */
export function readingOf(c: Counts): Reading | null {
  const total = totalOf(c);
  if (!total) return null;
  if (c.green / total >= 0.7) return "green";
  if (c.red / total >= 0.5) return "red";
  return "mixed";
}
