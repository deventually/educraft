/**
 * "Mijn werk" (new design, piece 2): what the page does with the list of saved work. A filter
 * per kind of work, a search over title, tool and course, and groups per period. Pure and
 * client-safe; the loader passes each item's day in the institution's time zone.
 */
import { type IsoDate, addDays, mondayOf } from "~/lib/calendar/weeks";
import { TOOL_GOALS, type TeachingGoal } from "~/lib/registry/goals";
import { modeOf } from "~/lib/registry/modes";
import type { Tool } from "~/lib/registry/types";

export type WorkKind = "lessons" | "tests" | "reviews" | "chats";

/** The filters in their display order; "all" comes first. */
export const WORK_FILTERS = ["all", "lessons", "tests", "reviews", "chats"] as const;
export type WorkFilter = (typeof WORK_FILTERS)[number];

/** Each moment of the tool page belongs to one kind of work. */
const KIND_OF_GOAL: Record<TeachingGoal, WorkKind> = {
  design: "lessons",
  lesson: "lessons",
  test: "tests",
  after: "reviews",
  students: "chats",
  self: "chats",
};

/** The kind of work a tool makes: every conversation is a conversation, else its moment. */
export function workKindOf(
  tool: Pick<Tool, "slug" | "mode" | "chat" | "stages"> | undefined,
): WorkKind | null {
  if (!tool) return null;
  if (modeOf(tool).kind === "chat") return "chats";
  const goal = TOOL_GOALS[tool.slug];
  return goal ? KIND_OF_GOAL[goal] : null;
}

export type Period = "today" | "thisWeek" | "lastWeek" | "earlier";

/** Which period a day falls in, seen from today; weeks run from Monday. */
export function periodOf(day: IsoDate, today: IsoDate): Period {
  if (day === today) return "today";
  const monday = mondayOf(today);
  if (day >= monday) return "thisWeek";
  if (day >= addDays(monday, -7)) return "lastWeek";
  return "earlier";
}

type Searchable = {
  title: string;
  tool: string;
  courses: string[];
  kind: WorkKind | string | null;
};

/** The items of the chosen kind whose title, tool or course holds the search text. */
export function filterWork<T extends Searchable>(
  items: T[],
  { query, kind }: { query: string; kind: WorkFilter },
): T[] {
  const needle = query.trim().toLocaleLowerCase();
  return items.filter(
    (i) =>
      (kind === "all" || i.kind === kind) &&
      (!needle || [i.title, i.tool, ...i.courses].join(" ").toLocaleLowerCase().includes(needle)),
  );
}

/** Consecutive groups per period, in the order of the list (newest first); none empty. */
export function groupByPeriod<T extends { day: IsoDate }>(
  items: T[],
  today: IsoDate,
): { period: Period; items: T[] }[] {
  const groups: { period: Period; items: T[] }[] = [];
  for (const item of items) {
    const period = periodOf(item.day, today);
    const last = groups.at(-1);
    if (last?.period === period) last.items.push(item);
    else groups.push({ period, items: [item] });
  }
  return groups;
}

/**
 * One piece of work per entry (going on from "Mijn werk" makes versions): the newest version
 * stands for it, the earlier ones go with it. The rows come newest first.
 */
export function groupVersions<T extends { id: string; entryId: string | null }>(
  rows: T[],
): { entryId: string; latest: T; earlier: T[] }[] {
  const entries = new Map<string, { entryId: string; latest: T; earlier: T[] }>();
  for (const row of rows) {
    const entryId = row.entryId ?? row.id;
    const entry = entries.get(entryId);
    if (entry) entry.earlier.push(row);
    else entries.set(entryId, { entryId, latest: row, earlier: [] });
  }
  return [...entries.values()];
}
