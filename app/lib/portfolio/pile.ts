/**
 * De stapel (BDB/BKE step 4): what the form still asks for and is not on the pile, and what is
 * on it, per learning outcome. Pure and advisory, no AI.
 */
import { asksFeedback, requirementChecklist, requirementMet } from "./requirements";
import type { DossierData } from "./types";

export interface PileNeed {
  outcomeId: string;
  line: string;
  /** The line asks for feedback from someone else: the page offers a request to copy. */
  feedback: boolean;
}

/** Every required line without evidence, in the order of the form. */
export function pileNeeds(d: DossierData): PileNeed[] {
  return d.framework.outcomes.flatMap((o) =>
    requirementChecklist(d, o.id)
      .filter((r) => !requirementMet(r))
      .map((r) => ({ outcomeId: o.id, line: r.line, feedback: asksFeedback(r.line) })),
  );
}

/** The evidence titles per learning outcome (by its first criterion); `null` holds the rest. */
export function pileSorted(d: DossierData): {
  count: number;
  groups: { outcomeId: string | null; titles: string[] }[];
} {
  const outcomeOf = new Map(
    d.framework.outcomes.flatMap((o) => o.criteria.map((c) => [c.id, o.id] as const)),
  );
  const order = [...d.framework.outcomes.map((o) => o.id), null];
  const titles = new Map<string | null, string[]>();
  for (const e of d.evidence) {
    const key = e.criterionIds.map((id) => outcomeOf.get(id)).find(Boolean) ?? null;
    titles.set(key, [...(titles.get(key) ?? []), e.title]);
  }
  return {
    count: d.evidence.length,
    groups: order.flatMap((id) => {
      const t = titles.get(id);
      return t ? [{ outcomeId: id, titles: t }] : [];
    }),
  };
}
