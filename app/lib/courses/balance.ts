/**
 * The meter "Leerstrategieën in je ontwerp" (design routes, step 4): which of the six learning
 * strategies the lessons use, and where the lessons take place. Pure and advisory, like
 * `checkAlignment`: it counts, never changes the course, and uses no AI.
 */
import { STRATEGY_IDS, type StrategyId } from "~/lib/methods/strategies";
import { allMethods } from "./blended";
import { activePart } from "./cards";
import type { CourseData, LessonPlace } from "./types";

export interface DesignBalance {
  /** The lessons and assignments that have at least one method. */
  lessons: number;
  /** Per strategy, in the order of the six, the lessons whose methods use it here. */
  strategies: { id: StrategyId; lessons: number }[];
  /** Lessons and assignments per place; `unsaid` for those without one. */
  places: Record<LessonPlace | "unsaid", number>;
}

export function designBalance(design: CourseData): DesignBalance {
  // Only the lessons that count (deel 5): an inactive one stays on the board, grey.
  const d = activePart(design);
  // A blended lesson's preparation and follow-up count as part of the lesson.
  const withMethods = d.activities.filter((a) => allMethods(a).length > 0);
  const uses = (a: (typeof withMethods)[number], s: StrategyId) =>
    allMethods(a).some((m) => m.strategies?.includes(s));
  const places = { online: 0, "on-site": 0, unsaid: 0 };
  for (const a of d.activities) places[a.place ?? "unsaid"]++;
  return {
    lessons: withMethods.length,
    strategies: STRATEGY_IDS.map((id) => ({
      id,
      lessons: withMethods.filter((a) => uses(a, id)).length,
    })),
    places,
  };
}
