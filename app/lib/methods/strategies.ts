/**
 * The six learning strategies (BESLUIT-2026-11-30-3): how a learner takes in, processes and
 * stores what is taught. They are the six principles of appendix G of The Pedagogical Promptbook
 * (pp. 355–356), under the names the engagement check (`engagement-check@v1`) already shows.
 * Data, never a branch: a design names a strategy only by one of these ids.
 */
import type { Locale } from "~/lib/i18n";

export const STRATEGY_IDS = [
  "retrieval",
  "spaced",
  "interleaving",
  "dual-coding",
  "concrete-examples",
  "elaboration",
] as const;
export type StrategyId = (typeof STRATEGY_IDS)[number];

export const STRATEGIES: { id: StrategyId; name: Record<Locale, string> }[] = [
  { id: "retrieval", name: { nl: "Ophalen uit het geheugen", en: "Retrieval Practice" } },
  { id: "spaced", name: { nl: "Gespreid oefenen", en: "Spaced Practice" } },
  { id: "interleaving", name: { nl: "Afwisselen", en: "Interleaving" } },
  { id: "dual-coding", name: { nl: "Woord en beeld", en: "Dual Coding" } },
  { id: "concrete-examples", name: { nl: "Concrete voorbeelden", en: "Concrete Examples" } },
  { id: "elaboration", name: { nl: "Uitleggen en verbinden", en: "Elaboration" } },
];

/**
 * Spacing and interleaving are ways to plan any activity over time, not a property of one
 * method: a retrieval quiz is spaced practice only when it asks about earlier weeks.
 */
export const PLANNING_STRATEGIES: readonly StrategyId[] = ["spaced", "interleaving"];
