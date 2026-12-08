/**
 * Live voting (BESLUIT-2026-12-08-1): from the class's votes to the reading the teacher records
 * in lesson mode. Advice only: the teacher takes it over with a tap, or picks another.
 */
import { READINGS, type Reading } from "~/lib/lessonMode/live";

export type Counts = Record<Reading, number>;

export const totalOf = (c: Counts): number => READINGS.reduce((n, r) => n + c[r], 0);

/** Seven in ten agreeing reads as mostly green, half or more not getting it as mostly red. */
export function readingOf(c: Counts): Reading | null {
  const total = totalOf(c);
  if (!total) return null;
  if (c.green / total >= 0.7) return "green";
  if (c.red / total >= 0.5) return "red";
  return "mixed";
}
