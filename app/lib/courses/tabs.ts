/**
 * The tabs of a course page (design routes, step 2, BESLUIT-2026-11-30-1): the design on one
 * page (outcomes, lessons and tests per week), the check, and the settings and sharing a teacher
 * rarely needs. The tab lives in the URL (`?tab=`), so every tab can be linked to and a form
 * posts back to the tab it was on.
 */
export const COURSE_TABS = ["design", "check", "settings"] as const;

export type CourseTab = (typeof COURSE_TABS)[number];

/**
 * The five tabs before step 2, and the tab that holds each now. Old links, bookmarks and the
 * places that still name them keep working.
 */
const FORMER_TABS = {
  overview: "design",
  outcomes: "design",
  plan: "design",
  documents: "settings",
} as const satisfies Record<string, CourseTab>;

type FormerTab = keyof typeof FORMER_TABS;

const isFormer = (value: string): value is FormerTab => Object.hasOwn(FORMER_TABS, value);

/** The tab a `?tab=` value names (also a former tab's name); anything else is the design. */
export function courseTab(value: string | null): CourseTab {
  if (value && isFormer(value)) return FORMER_TABS[value];
  return COURSE_TABS.find((t) => t === value) ?? "design";
}

/** The link to a tab of a course, optionally to an anchor on it. */
export function courseTabHref(
  courseId: string,
  tab: CourseTab | FormerTab,
  anchor?: string,
): string {
  const to = courseTab(tab);
  const base = `/courses/${encodeURIComponent(courseId)}`;
  const query = to === "design" ? "" : `?tab=${to}`;
  return `${base}${query}${anchor ? `#${anchor}` : ""}`;
}

/** Where work kept with a course shows: "Gekoppeld werk" under settings and sharing. */
export const LINKED_WORK_ANCHOR = "linked-work";
