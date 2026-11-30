/**
 * The five doors on Start (design routes, step 5, BESLUIT-2026-11-30-2): a teacher begins
 * where they already are. Every door leads to the same design; until doors 2 to 5 get their
 * own proposal (steps 8 to 11), the story starts a course whose design form proposes the
 * outcomes (the existing prompt), and each door names the tools that fit it. No AI here.
 */
import { DESIGN_LIMITS } from "~/lib/courses/design";

export const DOOR_IDS = ["learn", "do", "assess", "material", "happening"] as const;

export type DoorId = (typeof DOOR_IDS)[number];

/** Each door with the existing tools that fit it (registry slugs, checked by a test). */
export const DOORS: readonly { id: DoorId; tools: readonly string[] }[] = [
  { id: "learn", tools: ["guided-reflection", "contextualization"] },
  { id: "do", tools: ["lesson-plan", "engagement-check", "cognitive-architect"] },
  { id: "assess", tools: ["authentic-assessment", "rubric-builder", "test-items"] },
  { id: "material", tools: ["clear-assignment", "engagement-check", "differentiation"] },
  { id: "happening", tools: ["test-analysis", "arcs-reactor", "differentiation"] },
];

/** The story becomes the course's description, so it is as long as that may be. */
export const TELL_MAX = DESIGN_LIMITS.description;

/** A course name is short; the teacher can rename it under settings. */
const NAME_MAX = 60;

/** A name for the course from the teacher's story: its first sentence or line, cut at a word. */
export function courseNameFrom(story: string): string {
  const first =
    story
      .trim()
      .split(/[.!?\n]/)[0]
      ?.trim()
      .replace(/\s+/g, " ") ?? "";
  if (first.length <= NAME_MAX) return first;
  const cut = first.slice(0, NAME_MAX - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > 0 ? cut.slice(0, space) : cut).trimEnd()}…`;
}
