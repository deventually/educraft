/**
 * "Wat wil je bereiken?" (design routes, step 4, BESLUIT-2026-11-30-6): a fixed lookup table from
 * what a teacher wants to reach to methods from the catalogue, after Bastiaan's own table, and the
 * methods per learning strategy, from the catalogue's first mapping (BESLUIT-2026-11-30-3). No AI;
 * a method is named only by its catalogue id.
 */
import type { Locale } from "~/lib/i18n";
import { METHODS } from "./catalogue";
import type { StrategyId } from "./strategies";

export interface MethodGoal {
  /** A stable English slug, never shown. */
  id: string;
  name: Record<Locale, string>;
  methodIds: string[];
}

export const METHOD_GOALS: MethodGoal[] = [
  {
    id: "skill",
    name: { nl: "Een handeling aanleren", en: "Learning a skill" },
    methodIds: ["demonstration", "guided-practice"],
  },
  {
    id: "argue",
    name: { nl: "Argumentatie ontwikkelen", en: "Developing argumentation" },
    methodIds: ["structured-debate", "dilemma-discussion"],
  },
  {
    id: "relate-concepts",
    name: {
      nl: "Relaties tussen begrippen begrijpen",
      en: "Understanding how concepts relate",
    },
    methodIds: ["concept-map"],
  },
  {
    id: "recall",
    name: { nl: "Kennis ophalen", en: "Recalling knowledge" },
    methodIds: ["retrieval-quiz"],
  },
  {
    id: "apply",
    name: { nl: "Kennis toepassen", en: "Applying knowledge" },
    methodIds: ["case-discussion", "practical-task", "simulation"],
  },
  {
    id: "research",
    name: { nl: "Onderzoeksvaardigheden ontwikkelen", en: "Developing research skills" },
    methodIds: ["experiment", "research-task"],
  },
  {
    id: "reflect",
    name: { nl: "Reflecteren op het eigen handelen", en: "Reflecting on one's own practice" },
    methodIds: ["learning-log", "intervision"],
  },
];

/**
 * The catalogue's methods that use a learning strategy, in catalogue order. Spacing is a way to
 * plan, not a property of a method (`PLANNING_STRATEGIES`): it offers the retrieval methods, to
 * use over earlier weeks.
 */
export function methodsForStrategy(strategy: StrategyId): string[] {
  const by = strategy === "spaced" ? "retrieval" : strategy;
  return METHODS.filter((m) => m.strategies.includes(by)).map((m) => m.id);
}
