/**
 * "Vandaag" on the dossier (BDB/BKE step 3): the next step, and a few alternatives, derived from
 * what the dossier holds. Never stored, no AI, advisory like `dossierRoute`: it changes nothing.
 * One kind of step per place in the list, in the order a teacher best does them: the framework,
 * open spots, the teacher's own mark where the coach sees it shown, a chapter the coach has not
 * read, evidence the form asks for, writing, beginning the next outcome, and at the end handing in.
 * The minutes are a rough guide for "Vandaag · ongeveer N minuten".
 */
import { markersIn } from "./openSpots";
import { wordCount } from "./progress";
import { requirementChecklist, requirementMet } from "./requirements";
import { criterionThreads } from "./thread";
import type { DossierData, Outcome } from "./types";

export type TodayItem =
  | { kind: "framework"; minutes: number }
  | { kind: "spots"; outcomeId: string; n: number; minutes: number }
  | { kind: "tick"; outcomeId: string; n: number; minutes: number }
  | { kind: "read"; outcomeId: string; minutes: number }
  | { kind: "required"; outcomeId: string; detail: string; minutes: number }
  | { kind: "write"; outcomeId: string; minutes: number }
  | { kind: "begin"; outcomeId: string; minutes: number }
  | { kind: "finish"; minutes: number };

const chapterOf = (d: DossierData, o: Outcome) =>
  d.chapters.find((ch) => ch.outcomeId === o.id)?.text ?? "";

/** Every next step, the best first; at least one when the dossier has outcomes. */
export function todayItems(d: DossierData): TodayItem[] {
  const outcomes = d.framework.outcomes.filter((o) => o.criteria.length > 0);
  if (outcomes.length === 0 || d.framework.confirmedAt === undefined)
    return [{ kind: "framework", minutes: 10 }];
  const items: TodayItem[] = [];
  const first = <T>(pick: (o: Outcome) => T | undefined): T | undefined => {
    for (const o of outcomes) {
      const found = pick(o);
      if (found !== undefined) return found;
    }
    return undefined;
  };
  const push = (item: TodayItem | undefined) => {
    if (item) items.push(item);
  };
  push(
    first((o) => {
      const n = markersIn(chapterOf(d, o)).length;
      return n > 0 ? { kind: "spots", outcomeId: o.id, n, minutes: 5 } : undefined;
    }),
  );
  push(
    first((o) => {
      const verdicts = new Map(
        (d.reviews?.[o.id]?.review.criteria ?? []).map((c) => [c.criterionId, c.verdict]),
      );
      const n = o.criteria.filter(
        (c) => verdicts.get(c.id) === "shown" && d.status[c.id] !== "shown",
      ).length;
      return n > 0 ? { kind: "tick", outcomeId: o.id, n, minutes: 2 } : undefined;
    }),
  );
  push(
    first((o) =>
      wordCount(chapterOf(d, o)) > 0 && !d.reviews?.[o.id]
        ? { kind: "read", outcomeId: o.id, minutes: 2 }
        : undefined,
    ),
  );
  push(
    first((o) => {
      const missing = requirementChecklist(d, o.id).find((r) => !requirementMet(r));
      return missing
        ? { kind: "required", outcomeId: o.id, detail: missing.line, minutes: 5 }
        : undefined;
    }),
  );
  push(
    first((o) => {
      const own = new Set(o.criteria.map((c) => c.id));
      const evidence = d.evidence.some((e) => e.criterionIds.some((id) => own.has(id)));
      const written = wordCount(chapterOf(d, o)) > 0;
      if (written) return undefined;
      return evidence
        ? { kind: "write", outcomeId: o.id, minutes: 15 }
        : { kind: "begin", outcomeId: o.id, minutes: 10 };
    }),
  );
  const allShown = outcomes.every((o) => o.criteria.every((c) => d.status[c.id] === "shown"));
  if (allShown) items.push({ kind: "finish", minutes: 10 });
  else if (items.length === 0) {
    // Everything is written and read: what is left is working on the first unfinished outcome.
    const open = outcomes.find((o) => o.criteria.some((c) => d.status[c.id] !== "shown"));
    if (open) items.push({ kind: "write", outcomeId: open.id, minutes: 15 });
  }
  return items;
}

/** One block per criterion, as the dossier shows it. */
export type CriterionBlock = "empty" | "started" | "coach" | "mine";

/** Per criterion how far it is: nothing, evidence or text, the coach sees it, the teacher's mark. */
export function criterionBlocks(d: DossierData, outcome: Outcome): CriterionBlock[] {
  return criterionThreads(d, outcome).map((t) => {
    if (t.shown) return "mine";
    if (t.review?.verdict === "shown") return "coach";
    return t.evidence.length > 0 || t.inText === "yes" ? "started" : "empty";
  });
}
