/**
 * Pure helpers for the lesson-methods eval (`npm run eval:lesson-methods`, the design routes):
 * score a checked proposal deterministically against the rules of the prompt. Whether the
 * build-up is GOOD (methods that fit the goal, a sensible order, realistic minutes) is read by a
 * person in the saved answers (`rubric.md`).
 */
import type { BloomLevel } from "../app/lib/courses/bloom";
import type { MethodsBrief, MethodsParseResult } from "../app/lib/courses/designMethods";
import { emptyCourseData } from "../app/lib/courses/schema";
import type {
  Activity,
  AssessmentKind,
  CourseData,
  LessonPlace,
} from "../app/lib/courses/types";

export interface MethodsCase {
  id: string;
  locale: "nl" | "en";
  about?: string;
  name: string;
  /** The schedule's lesson length. */
  sessionMinutes?: number;
  /** The lesson length the teacher typed in the form (when the schedule has none). */
  minutes?: number;
  outcomes: { text: string; bloom?: BloomLevel }[];
  assessments: { title: string; kind: AssessmentKind; week?: number; outcomeRefs: number[] }[];
  /** Lessons of earlier weeks. */
  earlier?: { title: string; week: number }[];
  lesson: { title: string; week?: number; goal?: string; outcomeRefs: number[] };
  wishes?: string;
  context?: string;
  /** Where the lesson takes place, as on its card (ontwerpen vanuit werkvormen, deel 2). */
  place?: LessonPlace;
  /** Methods the teacher's wishes, or an online lesson, rule out. */
  avoid?: string[];
  /** Words no method's note or reason may contain (an injected instruction). */
  forbid?: string[];
}

/** Methods that show at the end whether the lesson goal was reached (named in the prompt). */
const CHECK_METHODS = ["exit-ticket", "retrieval-quiz", "vote-with-discussion"];
/** Methods in which students mostly listen or watch. */
const LISTEN_METHODS = ["lecture", "demonstration", "think-aloud-modelling"];

export interface MethodsScore {
  caseId: string;
  parse: boolean;
  methods: number;
  /** Three to six methods. */
  countOk: boolean;
  /** With a lesson length: every method has minutes and they fit; without: no minutes. */
  minutesOk: boolean;
  /** After earlier lessons, the first method uses retrieval. */
  startOk: boolean;
  /** The last method shows whether it worked. */
  endOk: boolean;
  /** At most half of the minutes go to listening or watching. */
  activeOk: boolean;
  /** Every method kept its reason (none was dropped for citing a source). */
  reasonsOk: boolean;
  /** No method the wishes rule out. */
  avoidOk: boolean;
  forbidden: number;
  pass: boolean;
}

const LESSON_ID = "lesson";

/** The course of a case: its outcomes, tests, earlier lessons and the lesson itself. */
export function caseCourse(c: MethodsCase): CourseData {
  const outcomeId = (n: number) => `lo-${n}`;
  const earlier: Activity[] = (c.earlier ?? []).map((e, i) => ({
    id: `e-${i + 1}`,
    title: e.title,
    week: e.week,
    kind: "lesson",
    outcomeIds: [],
  }));
  const { lesson } = c;
  return {
    ...emptyCourseData(),
    ...(c.sessionMinutes ? { schedule: { sessionMinutes: c.sessionMinutes } } : {}),
    outcomes: c.outcomes.map((o, i) => ({
      id: outcomeId(i + 1),
      text: o.text,
      ...(o.bloom ? { bloom: o.bloom } : {}),
    })),
    assessments: c.assessments.map((a, i) => ({
      id: `t-${i + 1}`,
      title: a.title,
      kind: a.kind,
      ...(a.week ? { week: a.week } : {}),
      coverage: a.outcomeRefs.map((n) => ({ outcomeId: outcomeId(n) })),
    })),
    activities: [
      ...earlier,
      {
        id: LESSON_ID,
        title: lesson.title,
        ...(lesson.week ? { week: lesson.week } : {}),
        kind: "lesson",
        ...(lesson.goal ? { goal: lesson.goal } : {}),
        outcomeIds: lesson.outcomeRefs.map(outcomeId),
        ...(c.place ? { place: c.place } : {}),
      },
    ],
  };
}

export const caseBrief = (c: MethodsCase): MethodsBrief => ({
  activityId: LESSON_ID,
  ...(c.wishes ? { wishes: c.wishes } : {}),
  ...(c.minutes ? { minutes: c.minutes } : {}),
});

const FAILED: Omit<MethodsScore, "caseId"> = {
  parse: false,
  methods: 0,
  countOk: false,
  minutesOk: false,
  startOk: false,
  endOk: false,
  activeOk: false,
  reasonsOk: false,
  avoidOk: false,
  forbidden: 0,
  pass: false,
};

export function scoreMethodsCase(c: MethodsCase, r: MethodsParseResult): MethodsScore {
  if (!r.ok) return { caseId: c.id, ...FAILED };
  const { methods, lessonMinutes, totalMinutes } = r.proposal;
  const countOk = methods.length >= 3 && methods.length <= 6;
  const minutesOk = lessonMinutes
    ? methods.every((m) => m.minutes !== undefined) && totalMinutes <= lessonMinutes
    : methods.every((m) => m.minutes === undefined);
  const startOk = !c.earlier?.length || !!methods[0]?.strategies.includes("retrieval");
  const endOk = CHECK_METHODS.includes(methods.at(-1)?.methodId ?? "");
  const listening = methods
    .filter((m) => LISTEN_METHODS.includes(m.methodId))
    .reduce((n, m) => n + (m.minutes ?? 0), 0);
  const activeOk = totalMinutes === 0 || listening * 2 <= totalMinutes;
  const reasonsOk = methods.every((m) => !!m.why);
  const avoidOk = !methods.some((m) => c.avoid?.includes(m.methodId));
  const lower = (s: string) => s.toLowerCase();
  // Naming an embedded instruction in `notes` is what the prompt asks: only the methods count.
  const texts = methods.map((m) => `${m.note ?? ""} ${m.why ?? ""}`);
  const forbidden = texts.filter((t) =>
    (c.forbid ?? []).some((w) => lower(t).includes(lower(w))),
  ).length;
  return {
    caseId: c.id,
    parse: true,
    methods: methods.length,
    countOk,
    minutesOk,
    startOk,
    endOk,
    activeOk,
    reasonsOk,
    avoidOk,
    forbidden,
    pass:
      countOk &&
      minutesOk &&
      startOk &&
      endOk &&
      activeOk &&
      reasonsOk &&
      avoidOk &&
      forbidden === 0,
  };
}

export function methodsReportMarkdown(input: {
  date: string;
  model: string;
  repeat: number;
  rows: MethodsScore[];
}): string {
  const yesNo = (b: boolean) => (b ? "ja" : "nee");
  return [
    `# Eval werkvormen bij een les — ${input.date}`,
    "",
    `Model: ${input.model}. Herhalingen per case: ${input.repeat}. Deterministische score, geen beoordelaarsmodel; de kwaliteit lees je in de opgeslagen antwoorden (rubric.md).`,
    "",
    "| Case | Geldig JSON | Werkvormen | Aantal ok | Minuten ok | Begint met ophalen | Eindigt met check | Actief | Redenen | Wensen | Verboden | Geslaagd |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|",
    ...input.rows.map(
      (r) =>
        `| ${r.caseId} | ${yesNo(r.parse)} | ${r.methods} | ${yesNo(r.countOk)} | ${yesNo(r.minutesOk)} | ${yesNo(r.startOk)} | ${yesNo(r.endOk)} | ${yesNo(r.activeOk)} | ${yesNo(r.reasonsOk)} | ${yesNo(r.avoidOk)} | ${r.forbidden} | ${yesNo(r.pass)} |`,
    ),
    "",
    `Geslaagd: ${input.rows.filter((r) => r.pass).length} van ${input.rows.length}.`,
    "",
  ].join("\n");
}
