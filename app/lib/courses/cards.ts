/**
 * A lesson or test card as one unit (Ontwerpen per vorm, deel 5): switch it off for now, duplicate
 * it, or copy it into another design. Pure and immutable: no server, no AI, inputs untouched.
 *
 * An inactive card stays on the board, grey, and counts nowhere else: every check, count and
 * document reads the design through `activePart`. A copy is a new card with fresh ids, active,
 * without the original's linked work, lesson runs or improvements; those stay with the original.
 * Copying into another design takes the outcomes the card uses along as the teacher chooses
 * (`OutcomeChoices`): linked to one of the target's outcomes, or added there as a new one. Deel 6
 * (moving a single lesson, test or workshop into a course) builds on `copyCardTo`.
 */
import { normalizeForMatch } from "~/lib/documents/locate";
import { COURSE_LIMITS } from "./schema";
import { canAdd, sizeShape } from "./size";
import type { Activity, Assessment, CopyOrigin, CourseData, LearningOutcome } from "./types";

export type CardKind = "activity" | "assessment";

export type Card = { kind: "activity"; card: Activity } | { kind: "assessment"; card: Assessment };

const isActive = (card: { inactive?: boolean }) => card.inactive !== true;

/** The design as the checks, counts and documents see it: without its inactive cards. */
export function activePart(d: CourseData): CourseData {
  if ([...d.activities, ...d.assessments].every(isActive)) return d;
  return {
    ...d,
    activities: d.activities.filter(isActive),
    assessments: d.assessments.filter(isActive),
  };
}

export function findCard(d: CourseData, id: string): Card | null {
  const activity = d.activities.find((a) => a.id === id);
  if (activity) return { kind: "activity", card: activity };
  const assessment = d.assessments.find((a) => a.id === id);
  return assessment ? { kind: "assessment", card: assessment } : null;
}

/**
 * Whether one more card of this kind may go into the design (`canAdd`): lessons and tests where
 * its size has them, and in a single lesson or single test only its one card.
 */
export function acceptsCard(d: CourseData, kind: CardKind): boolean {
  const room = canAdd(d);
  return kind === "activity" ? room.lessons : room.tests;
}

/** Whether one more card of this kind fits within the design's limits. */
export function hasRoom(d: CourseData, kind: CardKind): boolean {
  return kind === "activity"
    ? d.activities.length < COURSE_LIMITS.activities
    : d.assessments.length < COURSE_LIMITS.assessments;
}

function mustFind(d: CourseData, id: string): Card {
  const found = findCard(d, id);
  if (!found) throw new Error(`Unknown item: ${id}`);
  return found;
}

/** Switches a card off (it stays, grey) or on again. */
export function setCardActive(d: CourseData, id: string, active: boolean): CourseData {
  mustFind(d, id);
  const set = <T extends { id: string; inactive?: boolean }>(c: T): T => {
    if (c.id !== id) return c;
    const { inactive: _, ...rest } = c;
    return (active ? rest : { ...rest, inactive: true }) as T;
  };
  const next = structuredClone(d);
  return { ...next, activities: next.activities.map(set), assessments: next.assessments.map(set) };
}

const newId = (): string => crypto.randomUUID();
const unique = (ids: string[]) => [...new Set(ids)];

/**
 * Where a copy lands: whether the design has weeks, and the discipline it gets there. `keep`
 * (a move, deel 6) keeps the ids and whether the card is active.
 */
interface Place {
  weeks: boolean;
  disciplineId?: string;
  keep?: boolean;
}

/**
 * The fields every copy resets: a new id, active, the week only where there are weeks, outside
 * any block (a block belongs to the design it is in).
 */
function fresh<T extends { id: string; week?: number; inactive?: boolean; blockId?: string }>(
  card: T,
  place: Place,
): T {
  const { inactive, week, blockId: _, ...rest } = structuredClone(card);
  return {
    ...rest,
    id: place.keep ? card.id : newId(),
    ...(place.keep && inactive && { inactive }),
    ...(place.weeks && week !== undefined && { week }),
  } as T;
}

/**
 * A fresh copy of a card: new ids for it, its questions and its parts (the same ids with
 * `place.keep`); active; each outcome reference mapped by `outcome` (an id in the design it goes
 * to).
 */
export function cloneCard(found: Card, outcome: (id: string) => string, place: Place): Card {
  const id = (old: string) => (place.keep ? old : newId());
  if (found.kind === "activity") {
    const { disciplineId: _, ...a } = fresh(found.card, place);
    return {
      kind: "activity",
      card: {
        ...a,
        outcomeIds: unique(a.outcomeIds.map(outcome)),
        ...(place.disciplineId && { disciplineId: place.disciplineId }),
      },
    };
  }
  const t = fresh(found.card, place);
  const seen = new Set<string>();
  const coverage = t.coverage
    .map((c) => ({ ...c, outcomeId: outcome(c.outcomeId) }))
    .filter((c) => !seen.has(c.outcomeId) && seen.add(c.outcomeId));
  return {
    kind: "assessment",
    card: {
      ...t,
      coverage,
      ...(t.items && {
        items: t.items.map((i) => ({ ...i, id: id(i.id), outcomeId: outcome(i.outcomeId) })),
      }),
      ...(t.parts && {
        parts: t.parts.map((p) => ({
          ...p,
          id: id(p.id),
          outcomeIds: unique(p.outcomeIds.map(outcome)),
        })),
      }),
    },
  };
}

/** The design with the card added, right after `after` when given, else at the end. */
function withCard(d: CourseData, { kind, card }: Card, after?: string): CourseData {
  const insert = <T extends { id: string }>(list: T[], item: T) => {
    const at = after === undefined ? -1 : list.findIndex((c) => c.id === after);
    return at < 0 ? [...list, item] : [...list.slice(0, at + 1), item, ...list.slice(at + 1)];
  };
  return kind === "activity"
    ? { ...d, activities: insert(d.activities, card) }
    : { ...d, assessments: insert(d.assessments, card) };
}

/** A copy of the card right after it, under `title` (cut to the limit), active. */
export function duplicateCard(d: CourseData, id: string, title: string): CourseData {
  const found = mustFind(d, id);
  const copy = cloneCard(found, (o) => o, {
    weeks: true,
    ...(found.kind === "activity" && { disciplineId: found.card.disciplineId }),
  });
  copy.card.title = title.trim().slice(0, COURSE_LIMITS.title) || found.card.title;
  if (found.card.blockId) copy.card.blockId = found.card.blockId;
  return withCard(structuredClone(d), copy, id);
}

/** The outcomes the card uses (lesson, coverage, questions, parts), in the design's order. */
export function cardOutcomes(d: CourseData, id: string): LearningOutcome[] {
  const found = findCard(d, id);
  if (!found) return [];
  const used = new Set(
    found.kind === "activity"
      ? found.card.outcomeIds
      : [
          ...found.card.coverage.map((c) => c.outcomeId),
          ...(found.card.items ?? []).map((i) => i.outcomeId),
          ...(found.card.parts ?? []).flatMap((p) => p.outcomeIds),
        ],
  );
  return d.outcomes.filter((o) => used.has(o.id));
}

/** The choice for an outcome that is added to the target as a new one. */
export const NEW_OUTCOME = "new";

/** Per outcome the card uses (by its id in the source): a target outcome's id, or `NEW_OUTCOME`. */
export type OutcomeChoices = Record<string, string>;

/** Two outcome or discipline texts that read the same: case, spaces and end marks aside. */
export const sameText = (text: string) => normalizeForMatch(text).replace(/[.;:!?]+$/, "");

/** Links each outcome to the target's one with the same text (when exactly one), else new. */
export function suggestOutcomes(
  source: CourseData,
  id: string,
  target: CourseData,
): OutcomeChoices {
  return Object.fromEntries(
    cardOutcomes(source, id).map((o) => {
      const same = target.outcomes.filter((t) => sameText(t.text) === sameText(o.text));
      return [o.id, same.length === 1 && same[0] ? same[0].id : NEW_OUTCOME];
    }),
  );
}

/** A design a card can be copied into, with the kinds of card its size holds. */
export interface CopyTarget {
  id: string;
  name: string;
  accepts: CardKind[];
}

/** The question before a copy: where each outcome of the card goes in the target. */
export interface CopyAsk {
  cardId: string;
  targetId: string;
  targetName: string;
  /** The card's outcomes, each with the proposed choice (a target outcome's id, or "new"). */
  outcomes: { id: string; text: string; choice: string }[];
  /** The target's outcomes to link to. */
  options: { id: string; text: string }[];
}

export type CopyCardError = "not-found" | "not-accepted" | "invalid" | "limit";
export type CopyCardResult = { ok: true; data: CourseData } | { ok: false; error: CopyCardError };

/**
 * The target with a copy of the source's card at the end. Every outcome the card uses needs a
 * choice: a target outcome, or `NEW_OUTCOME` (its text, Bloom level and criteria come along; pack
 * tags do not, they belong to the source's pack). The week comes along in a design with weeks; a
 * discipline only when the target has one by the same name.
 */
export function copyCardTo(
  source: CourseData,
  id: string,
  target: CourseData,
  choices: OutcomeChoices,
  origin?: CopyOrigin,
): CopyCardResult {
  const found = findCard(source, id);
  if (!found) return { ok: false, error: "not-found" };
  if (!acceptsCard(target, found.kind)) return { ok: false, error: "not-accepted" };
  const known = new Set(target.outcomes.map((o) => o.id));
  const used = cardOutcomes(source, id);
  if (!used.every((o) => choices[o.id] === NEW_OUTCOME || known.has(choices[o.id] ?? "")))
    return { ok: false, error: "invalid" };

  const added: LearningOutcome[] = used
    .filter((o) => choices[o.id] === NEW_OUTCOME)
    .map(({ packTags: _, ...o }) => ({ ...structuredClone(o), id: newId() }));
  const map = new Map(used.map((o) => [o.id, choices[o.id] ?? ""]));
  for (const [i, o] of used.filter((u) => choices[u.id] === NEW_OUTCOME).entries())
    map.set(o.id, added[i]?.id ?? "");

  if (
    target.outcomes.length + added.length > COURSE_LIMITS.outcomes ||
    !hasRoom(target, found.kind)
  )
    return { ok: false, error: "limit" };

  const name = found.kind === "activity" ? found.card.disciplineId : undefined;
  const from = (source.disciplines ?? []).find((x) => x.id === name)?.name;
  const discipline = from
    ? (target.disciplines ?? []).find((x) => sameText(x.name) === sameText(from))
    : undefined;
  const copy = cloneCard(found, (o) => map.get(o) ?? o, {
    weeks: sizeShape(target.size).weeks,
    disciplineId: discipline?.id,
  });
  if (origin) copy.card.copiedFrom = origin;
  const next = structuredClone(target);
  return { ok: true, data: withCard({ ...next, outcomes: [...next.outcomes, ...added] }, copy) };
}
