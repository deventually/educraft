/**
 * A workshop, single lesson or single test in a course, and out again (Ontwerpen per vorm, deel
 * 6). Pure and immutable: no server, no AI, inputs untouched.
 *
 * `placeInCourse` moves (same ids, so linked work and lesson runs can follow) or copies (fresh
 * ids, the original stays) every card of the design into a course. Each outcome of the design
 * becomes one of the course's, or is added as a new one, as the teacher chooses. A workshop comes
 * in as one block: its cards name it, so the board shows where they came from and "Losmaken"
 * makes the same workshop again. `detachFromCourse` takes a card, or its whole block, out as a
 * design of its own: a block a workshop, a lesson a single lesson, a test a single test.
 */
import {
  type Card,
  cardOutcomes,
  cloneCard,
  NEW_OUTCOME,
  type OutcomeChoices,
  sameText,
} from "./cards";
import { COURSE_LIMITS } from "./schema";
import { sizeShape } from "./size";
import type {
  CardBlock,
  CopyOrigin,
  CourseData,
  CourseSize,
  Improvement,
  LearningOutcome,
} from "./types";

/** A design that can go into a course: a workshop, a single lesson or a single test. */
export const isLoose = (d: CourseData): boolean => (d.size ?? "course") !== "course";

/** Only a course takes other designs in. */
export const isCourse = (d: CourseData): boolean => !isLoose(d);

/** Every outcome of the design: each needs a place in the course, also one no card uses. */
export function placeOutcomes(d: CourseData): LearningOutcome[] {
  return d.outcomes;
}

/** Links each outcome to the course's one with the same text (when exactly one), else new. */
export function suggestPlacement(source: CourseData, target: CourseData): OutcomeChoices {
  return Object.fromEntries(
    placeOutcomes(source).map((o) => {
      const same = target.outcomes.filter((t) => sameText(t.text) === sameText(o.text));
      return [o.id, same.length === 1 && same[0] ? same[0].id : NEW_OUTCOME];
    }),
  );
}

/** A course a design can go into; `move` when the caller may also move it there. */
export interface PlaceTarget {
  id: string;
  name: string;
  move: boolean;
}

/** The question before placing: where each outcome of the design goes in the course. */
export interface PlaceAsk {
  targetId: string;
  targetName: string;
  mode: "move" | "copy";
  week?: number;
  outcomes: { id: string; text: string; choice: string }[];
  options: { id: string; text: string }[];
}

export type PlaceError = "not-course" | "not-loose" | "invalid" | "limit";
export type PlaceResult =
  | { ok: true; data: CourseData; cardIds: string[] }
  | { ok: false; error: PlaceError };

const cardsOf = (d: CourseData): Card[] => [
  ...d.activities.map((card): Card => ({ kind: "activity", card })),
  ...d.assessments.map((card): Card => ({ kind: "assessment", card })),
];

/**
 * The course with every card of `source` added at the end, in `week` when given. A move keeps
 * the ids and the improvements (the design's own go to its first card); a copy gets fresh ids and
 * leaves the improvements with the original. `cardIds` are the cards' ids in the course.
 */
export function placeInCourse(
  source: { name: string; data: CourseData },
  target: CourseData,
  choices: OutcomeChoices,
  options: { mode: "move" | "copy"; week?: number; origin?: CopyOrigin },
): PlaceResult {
  if (!isCourse(target)) return { ok: false, error: "not-course" };
  if (!isLoose(source.data)) return { ok: false, error: "not-loose" };
  const known = new Set(target.outcomes.map((o) => o.id));
  const outcomes = placeOutcomes(source.data);
  if (!outcomes.every((o) => choices[o.id] === NEW_OUTCOME || known.has(choices[o.id] ?? "")))
    return { ok: false, error: "invalid" };

  const added = outcomes
    .filter((o) => choices[o.id] === NEW_OUTCOME)
    .map(({ packTags: _, ...o }) => ({ ...structuredClone(o), id: crypto.randomUUID() }));
  const map = new Map(outcomes.map((o) => [o.id, choices[o.id] ?? ""]));
  for (const [i, o] of outcomes.filter((u) => choices[u.id] === NEW_OUTCOME).entries())
    map.set(o.id, added[i]?.id ?? "");

  const cards = cardsOf(source.data);
  const lessons = cards.filter((c) => c.kind === "activity").length;
  if (
    target.outcomes.length + added.length > COURSE_LIMITS.outcomes ||
    target.activities.length + lessons > COURSE_LIMITS.activities ||
    target.assessments.length + cards.length - lessons > COURSE_LIMITS.assessments ||
    (target.blocks?.length ?? 0) >= COURSE_LIMITS.assessments
  )
    return { ok: false, error: "limit" };

  const keep = options.mode === "move";
  const block: CardBlock | null =
    source.data.size === "workshop"
      ? {
          id: crypto.randomUUID(),
          name: source.name.trim().slice(0, COURSE_LIMITS.title),
          ...(blockSchedule(source.data) && { schedule: blockSchedule(source.data) }),
        }
      : null;
  const placed = cards.map((c) => {
    const copy = cloneCard(c, (o) => map.get(o) ?? o, { weeks: false, keep });
    if (options.week !== undefined) copy.card.week = options.week;
    if (block) copy.card.blockId = block.id;
    if (!keep && options.origin) copy.card.copiedFrom = { ...options.origin, cardId: c.card.id };
    return copy;
  });

  const next = structuredClone(target);
  const first = placed[0];
  const improvements = keep
    ? (source.data.improvements ?? []).map(
        (i): Improvement =>
          i.place.kind === "course" && first
            ? { ...structuredClone(i), place: { kind: first.kind, id: first.card.id } }
            : structuredClone(i),
      )
    : [];
  const allImprovements = [...(next.improvements ?? []), ...improvements].slice(
    0,
    COURSE_LIMITS.improvements,
  );
  return {
    ok: true,
    cardIds: placed.map((c) => c.card.id),
    data: {
      ...next,
      ...(block && { blocks: [...(next.blocks ?? []), block] }),
      ...(allImprovements.length > 0 && { improvements: allImprovements }),
      outcomes: [...next.outcomes, ...added],
      activities: [
        ...next.activities,
        ...placed.flatMap((c) => (c.kind === "activity" ? [c.card] : [])),
      ],
      assessments: [
        ...next.assessments,
        ...placed.flatMap((c) => (c.kind === "assessment" ? [c.card] : [])),
      ],
    },
  };
}

function blockSchedule(d: CourseData): CardBlock["schedule"] | undefined {
  const { sessionMinutes, groupSize, deliveryMode } = d.schedule ?? {};
  const schedule = {
    ...(sessionMinutes !== undefined && { sessionMinutes }),
    ...(groupSize !== undefined && { groupSize }),
    ...(deliveryMode !== undefined && { deliveryMode }),
  };
  return Object.keys(schedule).length > 0 ? schedule : undefined;
}

export type DetachError = "not-course" | "not-found";
export type DetachResult =
  | { ok: true; name: string; loose: CourseData; course: CourseData; cardIds: string[] }
  | { ok: false; error: DetachError };

/**
 * The course without the card (or its whole block), and that card or block as a design of its
 * own: a workshop under the block's name, else a single lesson or single test under the card's
 * title. The cards keep their ids, so linked work and lesson runs can follow; their outcomes come
 * along as copies (the course keeps its own, other cards may use them), and so do the
 * improvements placed at them. No week, block or discipline: a loose design has none of those.
 */
export function detachFromCourse(d: CourseData, cardId: string): DetachResult {
  if (!isCourse(d)) return { ok: false, error: "not-course" };
  const card = cardsOf(d).find((c) => c.card.id === cardId);
  if (!card) return { ok: false, error: "not-found" };
  const block = card.card.blockId
    ? (d.blocks ?? []).find((b) => b.id === card.card.blockId)
    : undefined;
  const taken = block ? cardsOf(d).filter((c) => c.card.blockId === block.id) : [card];
  const ids = new Set(taken.map((c) => c.card.id));

  const used = new Set(taken.flatMap((c) => cardOutcomes(d, c.card.id).map((o) => o.id)));
  const outcomes = d.outcomes
    .filter((o) => used.has(o.id))
    .map((o) => ({ ...structuredClone(o), id: crypto.randomUUID() }));
  const map = new Map(
    d.outcomes.filter((o) => used.has(o.id)).map((o, i) => [o.id, outcomes[i]?.id ?? o.id]),
  );
  const size: CourseSize = block ? "workshop" : card.kind === "activity" ? "lesson" : "test";
  const loose = taken.map((c) => {
    const copy = cloneCard(c, (o) => map.get(o) ?? o, { weeks: sizeShape(size).weeks, keep: true });
    if (copy.kind === "activity") delete copy.card.disciplineId;
    else delete copy.card.weight;
    return copy;
  });
  const placedAt = (i: Improvement) => i.place.kind !== "course" && ids.has(i.place.id);
  const improvements = (d.improvements ?? []).filter(placedAt);
  const rest = (d.improvements ?? []).filter((i) => !placedAt(i));
  const blocks = (d.blocks ?? []).filter((b) => b.id !== block?.id);
  const { improvements: _, blocks: __, ...course } = structuredClone(d);
  return {
    ok: true,
    name: block?.name ?? card.card.title,
    cardIds: taken.map((c) => c.card.id),
    loose: {
      size,
      ...(block?.schedule && { schedule: structuredClone(block.schedule) }),
      outcomes,
      activities: loose.flatMap((c) => (c.kind === "activity" ? [c.card] : [])),
      assessments: loose.flatMap((c) => (c.kind === "assessment" ? [c.card] : [])),
      ...(improvements.length > 0 && { improvements: structuredClone(improvements) }),
    },
    course: {
      ...course,
      ...(blocks.length > 0 && { blocks }),
      ...(rest.length > 0 && { improvements: rest }),
      activities: course.activities.filter((a) => !ids.has(a.id)),
      assessments: course.assessments.filter((a) => !ids.has(a.id)),
    },
  };
}
