/**
 * Lesson mode, looking back per group (BESLUIT-2026-12-08-1): from the teacher's kept runs of a
 * lesson, newest first, the last time with this label (none: the last time without one) and the
 * latest time of each other group, to compare. Pure.
 */
import type { LessonLook } from "./look";

export interface KeptTime {
  label: string | null;
  look: LessonLook;
  at: string;
}

/** How many other groups the teacher page shows. */
const OTHERS_MAX = 6;

export function historyOf(
  runs: { look: LessonLook; createdAt: Date }[],
  label: string | null,
): { last: KeptTime | null; others: KeptTime[] } {
  const latest = new Map<string | null, KeptTime>();
  for (const r of runs) {
    const own = r.look.label ?? null;
    if (!latest.has(own))
      latest.set(own, { label: own, look: r.look, at: r.createdAt.toISOString() });
  }
  return {
    last: latest.get(label) ?? null,
    others: [...latest.values()].filter((t) => t.label !== label).slice(0, OTHERS_MAX),
  };
}
