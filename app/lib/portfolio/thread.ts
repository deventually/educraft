/**
 * The thread of one criterion, the way an assessor follows it: is there evidence, does the
 * chapter say it, and what did the coach find. Pure and advisory, like `outcomeRoute`: it
 * changes nothing and uses no AI. Only the teacher's own mark counts as shown.
 */
import { wordCount } from "./progress";
import type { CriterionReview, DossierData, Outcome } from "./types";

/** Whether the chapter covers a criterion: "unknown" until the coach or the outline can tell. */
type InText = "yes" | "no" | "unknown";

export interface CriterionThread {
  criterionId: string;
  /** Titles of the evidence linked to this criterion. */
  evidence: string[];
  inText: InText;
  /** The coach's quote, only while it still stands in the chapter. */
  quote?: string;
  /** The coach's latest advice on this criterion. */
  review?: CriterionReview;
  /** The teacher's own mark. */
  shown: boolean;
}

/** Every criterion of the outcome, in order, with its thread. */
export function criterionThreads(d: DossierData, outcome: Outcome): CriterionThread[] {
  const chapter = d.chapters.find((ch) => ch.outcomeId === outcome.id)?.text ?? "";
  const empty = wordCount(chapter) === 0;
  const reviews = new Map(
    (d.reviews?.[outcome.id]?.review.criteria ?? []).map((r) => [r.criterionId, r]),
  );
  const sections = outlineState(chapter, outcome);
  return outcome.criteria.map((c) => {
    const review = reviews.get(c.id);
    const quote = review?.quote && chapter.includes(review.quote) ? review.quote : undefined;
    const section = sections.get(c.id);
    const inText: InText = empty
      ? "no"
      : section === "written" || quote
        ? "yes"
        : (review?.verdict === "missing" && !review.quote) || section === "empty"
          ? "no"
          : "unknown";
    return {
      criterionId: c.id,
      evidence: d.evidence.filter((e) => e.criterionIds.includes(c.id)).map((e) => e.title),
      inText,
      ...(quote ? { quote } : {}),
      ...(review ? { review } : {}),
      shown: d.status[c.id] === "shown",
    };
  });
}

/**
 * Per criterion the state of the outline sections that cover it: "written" when one has text
 * under its heading, "empty" when its heading stands with nothing under it. A criterion whose
 * section heading is not in the chapter is left out: the teacher may have written without it.
 */
function outlineState(chapter: string, outcome: Outcome): Map<string, "written" | "empty"> {
  const state = new Map<string, "written" | "empty">();
  if (!outcome.outline?.length) return state;
  const body = sectionBodies(chapter);
  for (const s of outcome.outline) {
    const text = body.get(s.title.trim().toLowerCase());
    if (text === undefined) continue;
    for (const id of s.criterionIds) {
      if (state.get(id) === "written") continue;
      state.set(id, wordCount(text) > 0 ? "written" : "empty");
    }
  }
  return state;
}

/** The text under each markdown heading of the chapter, by the heading's lowercased title. */
function sectionBodies(chapter: string): Map<string, string> {
  const bodies = new Map<string, string>();
  let current: string | null = null;
  for (const line of chapter.split("\n")) {
    const heading = /^#{1,6}\s+(.+?)\s*#*\s*$/.exec(line);
    if (heading) {
      current = (heading[1] ?? "").trim().toLowerCase();
      if (!bodies.has(current)) bodies.set(current, "");
    } else if (current !== null) {
      bodies.set(current, `${bodies.get(current) ?? ""}\n${line}`);
    }
  }
  return bodies;
}
