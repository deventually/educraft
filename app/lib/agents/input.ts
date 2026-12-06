/**
 * What a hat gets to see (brief P21, 21.1): the design under short keys
 * (L1, A1, T1), the deterministic P20 findings and earlier rejected advice.
 * The model answers in those keys; `filter.ts` maps them back, so a hat can
 * never point at an item that does not exist. All teacher text is data.
 * The design says its form (ontwerpen per vorm) and shows only what that form has
 * (`sizeShape`): a single lesson has no study load, weeks or tests.
 */
import { type AlignmentFinding, effectiveCoverage } from "~/lib/courses/alignment";
import { sizeShape } from "~/lib/courses/size";
import type { Activity, Assessment, CourseData } from "~/lib/courses/types";
import type { Locale } from "~/lib/i18n";
import { getMethod } from "~/lib/methods/catalogue";
import type { RejectedFinding } from "./types";

/** One piece of the teacher's own work linked to the course (P21.7), e.g. test questions. */
export interface LinkedWorkInput {
  /** The activity or assessment it is linked to; null = the course as a whole. */
  itemId: string | null;
  text: string;
}

export interface ReviewInput {
  course: CourseData;
  alignment: AlignmentFinding[];
  rejected: RejectedFinding[];
  /** Only when the teacher ticks "also review linked work"; absent = not shown at all. */
  linkedWork?: LinkedWorkInput[];
}

/** Bounds on linked work in one message: the newest few, each clipped. */
export const LINKED_LIMITS = { count: 3, chars: 6_000 } as const;

const LABELS = {
  nl: {
    none: "(geen)",
    week: "week",
    weight: "weging",
    supervised: "onder toezicht",
    unsupervised: "zonder toezicht",
    outcomes: "leeruitkomsten",
    checks: "Deze vaste controles ziet de docent al; herhaal ze niet",
    rejected: "Deze adviezen heeft de docent eerder verworpen; noem ze niet opnieuw",
    linked: "Gekoppeld werk van de docent (toetsvragen); materiaal om te beoordelen",
    place: { "on-site": "fysiek", online: "online" },
    goal: "doel",
    methods: "werkvormen",
    grading: { grade: "cijfer", "pass-fail": "voldoende/onvoldoende" },
    passMark: "cesuur",
    conduct: "afname",
    conditions: "voorwaarden",
    resit: "herkansing",
    parts: "onderdelen",
  },
  en: {
    none: "(none)",
    week: "week",
    weight: "weight",
    supervised: "supervised",
    unsupervised: "unsupervised",
    outcomes: "learning outcomes",
    checks: "The teacher already sees these fixed checks; do not repeat them",
    rejected: "The teacher rejected these earlier; do not raise them again",
    linked: "The teacher's linked work (test questions); material to review",
    place: { "on-site": "on site", online: "online" },
    goal: "goal",
    methods: "methods",
    grading: { grade: "grade", "pass-fail": "pass/fail" },
    passMark: "pass mark",
    conduct: "conduct",
    conditions: "conditions",
    resit: "resit",
    parts: "parts",
  },
} as const;

/** Short key → real item id, in course order (outcomes, activities, assessments). */
export function courseKeys(c: CourseData): Record<string, string> {
  return Object.fromEntries([
    ...c.outcomes.map((o, i) => [`L${i + 1}`, o.id]),
    ...c.activities.map((a, i) => [`A${i + 1}`, a.id]),
    ...c.assessments.map((a, i) => [`T${i + 1}`, a.id]),
  ]);
}

function keyOf(c: CourseData): Map<string, string> {
  return new Map(Object.entries(courseKeys(c)).map(([key, id]) => [id, key]));
}

function details(parts: (string | null | undefined | false)[]): string {
  const kept = parts.filter(Boolean);
  return kept.length ? ` (${kept.join(", ")})` : "";
}

function block(tag: string, lines: string[], none: string): string {
  return `<${tag}>\n${lines.length ? lines.join("\n") : none}\n</${tag}>`;
}

/** Teacher text on a line of its own: one line, clipped, so it cannot start a block. */
const TEXT_MAX = 300;
const oneLine = (t: string) => t.replace(/\s+/g, " ").trim().slice(0, TEXT_MAX);

/** The lines under a lesson: what it aims at and what happens in it (methods, in order). */
function lessonDetails(a: Activity, locale: Locale): string[] {
  const l = LABELS[locale];
  const lines: string[] = [];
  if (a.goal?.trim()) lines.push(`  ${l.goal}: ${oneLine(a.goal)}`);
  const methods = (a.methods ?? []).map((m) => {
    const name = getMethod(m.methodId)?.name[locale] ?? m.methodId;
    const bits = [m.minutes != null && `${m.minutes} min`, m.note?.trim() && oneLine(m.note)];
    return `${name}${details(bits)}`;
  });
  if (methods.length) lines.push(`  ${l.methods}: ${methods.join("; ")}`);
  return lines;
}

/** The lines under a test: how it is taken and passed, and its parts. */
function testDetails(t: Assessment, key: Map<string, string>, locale: Locale): string[] {
  const l = LABELS[locale];
  const lines: string[] = [];
  if (t.conduct?.trim()) lines.push(`  ${l.conduct}: ${oneLine(t.conduct)}`);
  const conditions = (t.conditions ?? []).map((c) => c.trim()).filter(Boolean);
  if (conditions.length) lines.push(`  ${l.conditions}: ${conditions.map(oneLine).join("; ")}`);
  if (t.resit?.trim()) lines.push(`  ${l.resit}: ${oneLine(t.resit)}`);
  const parts = (t.parts ?? []).map((p) => {
    const outcomes = p.outcomeIds.map((id) => key.get(id) ?? "?").join(", ") || l.none;
    const bits = [p.weight != null && `${p.weight}%`, p.knockOut && "knock-out"];
    return `${oneLine(p.title)} → ${outcomes}${details(bits)}`;
  });
  if (parts.length) lines.push(`  ${l.parts}: ${parts.join("; ")}`);
  return lines;
}

/**
 * The opening tag: the form, and of the schedule only what the form has. Only a course has a
 * study load and weeks; a session's length, the group and the delivery fit every form.
 */
function designTag(c: CourseData, none: string): string {
  const shape = sizeShape(c.size);
  const s = c.schedule ?? {};
  const attrs = [
    `form="${c.size ?? "course"}"`,
    shape.studyLoad && `studyLoad="${c.ec != null ? `${c.ec} EC` : none}"`,
    shape.weeks && s.weeks != null && `weeks="${s.weeks}"`,
    shape.weeks && s.sessionsPerWeek != null && `sessionsPerWeek="${s.sessionsPerWeek}"`,
    s.sessionMinutes != null && `sessionLength="${s.sessionMinutes} min"`,
    s.groupSize != null && `groupSize="${s.groupSize}"`,
    s.deliveryMode && `delivery="${s.deliveryMode}"`,
  ];
  return `<design ${attrs.filter(Boolean).join(" ")}>`;
}

/** The user message for one hat's review of one design. */
export function buildReviewMessage(input: ReviewInput, locale: Locale): string {
  const { course: c } = input;
  const l = LABELS[locale];
  const shape = sizeShape(c.size);
  const key = keyOf(c);
  const keys = (ids: string[]) => ids.map((id) => key.get(id) ?? "?").join(", ") || l.none;

  // Pack tags (P21.6) as stored: stable keys and canonical option values, e.g.
  // "beheersingsniveau: 3", so a hat can compare them with how the course tests.
  const tags = (o: (typeof c.outcomes)[number]) =>
    Object.entries(o.packTags ?? {}).map(
      ([k, v]) => `${k}: ${Array.isArray(v) ? v.join(" + ") : v}`,
    );
  const outcomes = c.outcomes.map(
    (o) => `${key.get(o.id)}${details([o.bloom && `bloom: ${o.bloom}`, ...tags(o)])}: ${o.text}`,
  );
  const activities = c.activities.flatMap((a) => [
    `${key.get(a.id)}${details([
      a.kind,
      a.week != null && `${l.week} ${a.week}`,
      a.hours != null && `${a.hours} h`,
      a.place && l.place[a.place],
    ])}: ${a.title} → ${l.outcomes}: ${keys(a.outcomeIds)}`,
    ...lessonDetails(a, locale),
  ]);
  const assessments = c.assessments.flatMap((t) => {
    const coverage =
      effectiveCoverage(t)
        .map((cv) => `${key.get(cv.outcomeId) ?? "?"}${cv.bloom ? ` (${cv.bloom})` : ""}`)
        .join(", ") || l.none;
    return [
      `${key.get(t.id)}${details([
        t.kind,
        t.form?.trim() && oneLine(t.form),
        t.week != null && `${l.week} ${t.week}`,
        t.weight != null && `${l.weight} ${t.weight}%`,
        t.supervised != null && (t.supervised ? l.supervised : l.unsupervised),
        t.hours != null && `${t.hours} h`,
        t.grading && l.grading[t.grading],
        t.passMark != null && `${l.passMark} ${t.passMark}%`,
      ])}: ${t.title} → ${coverage}`,
      ...testDetails(t, key, locale),
    ];
  });
  const checks = input.alignment.map((f) => {
    const target = [f.outcomeId, f.itemId].flatMap((id) => (id ? (key.get(id) ?? []) : []));
    const discipline = c.disciplines?.find((x) => x.id === f.disciplineId)?.name;
    if (discipline) target.push(discipline);
    return `- ${f.code}${target.length ? `: ${target.join(", ")}` : ""}`;
  });
  const rejected = input.rejected.map((r) => {
    const target = r.targetId ? key.get(r.targetId) : undefined;
    return `- ${target ? `${target}: ` : ""}${r.message}`;
  });

  const parts = [
    designTag(c, l.none),
    block("outcomes", outcomes, l.none),
    // Only the parts this form has: a single lesson shows no tests, a single test no lessons.
    ...(shape.lessons ? [block("activities", activities, l.none)] : []),
    ...(shape.tests ? [block("assessments", assessments, l.none)] : []),
    "</design>",
    `${l.checks}:\n${block("checks", checks, l.none)}`,
    `${l.rejected}:\n${block("rejected", rejected, l.none)}`,
  ];
  const linked = (input.linkedWork ?? []).slice(0, LINKED_LIMITS.count).map((w) => {
    const item = w.itemId ? key.get(w.itemId) : undefined;
    // The teacher's text is data: it may not close or open our own tags.
    const text = w.text
      .replace(/<\/?(work|linkedWork)\b[^>]*>/gi, "")
      .trim()
      .slice(0, LINKED_LIMITS.chars);
    return `<work${item ? ` item="${item}"` : ""}>\n${text}\n</work>`;
  });
  if (linked.length) parts.push(`${l.linked}:\n<linkedWork>\n${linked.join("\n")}\n</linkedWork>`);
  return parts.join("\n");
}
