/**
 * Proposing the methods of one lesson (the design routes, BESLUIT-2026-11-30-1), the pure half:
 * for a lesson of the course the AI proposes methods from the catalogue, in order, with minutes,
 * a few words on what each is about and why it fits. The teacher ticks and edits; `apply-methods`
 * sets what is ticked on the lesson.
 *
 * Nothing made up reaches the teacher (BESLUIT-2026-11-30-9): a method is a catalogue id, a
 * learning strategy comes from the catalogue (the model can only add the two that are about
 * planning), a reason names a source only from a fixed list and only when this lesson has it,
 * and a reason that cites research, an author or a link is dropped.
 * No server, no provider: `app/server/lessonMethods.server.ts` does the call.
 */
import { z } from "zod";
import { extractJson, wrapAsData } from "~/lib/ai/structuredAnswer";
import type { Locale } from "~/lib/i18n";
import { getMethod, METHOD_GROUPS } from "~/lib/methods/catalogue";
import {
  PLANNING_STRATEGIES,
  STRATEGIES,
  STRATEGY_IDS,
  type StrategyId,
} from "~/lib/methods/strategies";
import * as edit from "./edit";
import { optionalNumber, optionalText } from "./intentFields";
import { COURSE_LIMITS, CourseDataSchema } from "./schema";
import type { Activity, CourseData, LessonMethod } from "./types";

export const DESIGN_METHODS_LIMITS = {
  /** What the teacher wants the AI to know ("meer samenwerken"). */
  wishes: 500,
  why: 300,
  notes: 1_000,
  /** Lessons of earlier weeks named to the model, the latest ones. */
  earlier: 10,
};

/** Where a reason can come from. Anything else is no source (`undefined`). */
export const WHY_SOURCES = [
  "goal",
  "outcome",
  "assessment",
  "strategy",
  "wishes",
  "context",
] as const;
export type WhySource = (typeof WHY_SOURCES)[number];

const lessonOf = (d: CourseData, id: string): Activity | undefined =>
  d.activities.find((a) => a.id === id && a.kind === "lesson");

/** Methods are proposed for a lesson of this course; an assignment has no lesson time. */
export const canProposeMethods = (d: CourseData, activityId: string): boolean =>
  lessonOf(d, activityId) !== undefined;

// ── What the teacher gives ──────────────────────────────────────────────────

export interface MethodsBrief {
  activityId: string;
  wishes?: string;
  /** Asked only while the schedule has no session length; kept in the schedule. */
  minutes?: number;
}

const Id = z.string().min(1).max(COURSE_LIMITS.id);
const Minutes = optionalNumber(
  COURSE_LIMITS.sessionMinutes.min,
  COURSE_LIMITS.sessionMinutes.max,
  true,
);
const BriefSchema = z.object({
  activityId: Id,
  wishes: optionalText(DESIGN_METHODS_LIMITS.wishes),
  minutes: Minutes,
});

const one = (fd: FormData, name: string) => {
  const v = fd.get(name);
  return typeof v === "string" ? v : undefined;
};

/** The form above a proposal, checked again on the server; `null` for anything off. */
export function parseMethodsBrief(fd: FormData): MethodsBrief | null {
  const r = BriefSchema.safeParse({
    activityId: one(fd, "id"),
    wishes: one(fd, "wishes"),
    minutes: one(fd, "minutes"),
  });
  if (!r.success) return null;
  const { activityId, wishes, minutes } = r.data;
  return { activityId, ...(wishes ? { wishes } : {}), ...(minutes ? { minutes } : {}) };
}

/** The session length the teacher typed goes into the schedule, only where it has none. */
export function applyMethodsBrief(d: CourseData, b: MethodsBrief): CourseData {
  if (!b.minutes || d.schedule?.sessionMinutes !== undefined) return d;
  return { ...d, schedule: { ...d.schedule, sessionMinutes: b.minutes } };
}

const lessonMinutes = (d: CourseData, b: MethodsBrief): number | undefined =>
  d.schedule?.sessionMinutes ?? b.minutes;

// ── What the model sees ─────────────────────────────────────────────────────

interface MethodsInput {
  data: CourseData;
  brief: MethodsBrief;
  /** The course's context profile, as `formatProfile` writes it; "" for none. */
  context: string;
}

/** The tests that test an outcome this lesson serves. */
const testsOf = (d: CourseData, lesson: Activity) =>
  d.assessments.filter((a) => a.coverage.some((c) => lesson.outcomeIds.includes(c.outcomeId)));

const titled = (a: { title: string; week?: number }) =>
  a.week ? `${a.title} (week ${a.week})` : a.title;

/** The catalogue as the model reads it: every method by id, in the language of the answer. */
function catalogueText(locale: Locale): string {
  return METHOD_GROUPS.map((g) =>
    [
      `${g.name[locale]}:`,
      ...g.methods.map((m) => {
        const strategies = m.strategies.length ? ` [${m.strategies.join(", ")}]` : "";
        return `- ${m.id}: ${m.name[locale]}. ${m.description[locale]}${strategies}`;
      }),
    ].join("\n"),
  ).join("\n\n");
}

export function buildMethodsMessage(
  input: MethodsInput & { name: string; locale: Locale },
): string {
  const { data, brief, locale } = input;
  const lesson = lessonOf(data, brief.activityId);
  if (!lesson) return "";
  const parts = [
    `<course>${input.name.trim().slice(0, COURSE_LIMITS.title)}</course>`,
    `<lesson>${titled(lesson)}</lesson>`,
  ];
  if (lesson.goal) parts.push(wrapAsData("goal", lesson.goal));
  const outcomes = data.outcomes.filter((o) => lesson.outcomeIds.includes(o.id));
  const number = new Map(outcomes.map((o, i) => [o.id, i + 1]));
  if (outcomes.length)
    parts.push(
      wrapAsData(
        "outcomes",
        outcomes.map((o, i) => `${i + 1}. ${o.text}${o.bloom ? ` [${o.bloom}]` : ""}`).join("\n"),
      ),
    );
  const tests = testsOf(data, lesson);
  if (tests.length)
    parts.push(
      wrapAsData(
        "assessments",
        tests
          .map((a) => {
            const refs = a.coverage.flatMap((c) => number.get(c.outcomeId) ?? []);
            const when = a.week ? `, week ${a.week}` : "";
            return `- ${a.title} [${a.kind}${when}]: ${refs.join(", ")}`;
          })
          .join("\n"),
      ),
    );
  const week = lesson.week;
  const earlier = week ? data.activities.filter((a) => a.week !== undefined && a.week < week) : [];
  if (earlier.length)
    parts.push(
      wrapAsData(
        "earlier",
        earlier
          .slice(-DESIGN_METHODS_LIMITS.earlier)
          .map((a) => `- ${titled(a)}`)
          .join("\n"),
      ),
    );
  const minutes = lessonMinutes(data, brief);
  if (minutes) parts.push(`<minutes>${minutes}</minutes>`);
  if (lesson.place) parts.push(`<place>${lesson.place}</place>`);
  parts.push(wrapAsData("methods", catalogueText(locale)));
  parts.push(
    wrapAsData("strategies", STRATEGIES.map((s) => `- ${s.id}: ${s.name[locale]}`).join("\n")),
  );
  if (brief.wishes) parts.push(wrapAsData("wishes", brief.wishes, DESIGN_METHODS_LIMITS.wishes));
  if (input.context.trim()) parts.push(wrapAsData("context", input.context.trim()));
  return parts.join("\n\n");
}

// ── Checking the answer ─────────────────────────────────────────────────────

export interface ProposedMethod {
  key: string;
  methodId: string;
  minutes?: number;
  note?: string;
  strategies: StrategyId[];
  /** Why it fits this lesson; absent when the model gave none or cited a source of its own. */
  why?: string;
  /** Where the reason comes from; absent is "a proposal of the app, without a source". */
  source?: WhySource;
}

export interface MethodsProposal {
  activityId: string;
  /** The length of the lesson, when the course or the teacher said it. */
  lessonMinutes?: number;
  methods: ProposedMethod[];
  totalMinutes: number;
  /** By how many minutes the proposal runs over the lesson; 0 when it fits or is unknown. */
  overBy: number;
  notes?: string;
}

export type MethodsParseResult =
  | { ok: true; proposal: MethodsProposal; clipped: boolean }
  | { ok: false; error: "unparseable" }
  /** A valid answer without a usable method; `notes` is the model's explanation, if any. */
  | { ok: false; error: "empty"; notes?: string };

const RawMethods = z.object({
  methods: z.array(z.unknown()),
  notes: z.string().nullish(),
});
const RawMethod = z.object({
  method: z.string(),
  minutes: z.number().nullish(),
  note: z.string().nullish(),
  strategies: z.array(z.unknown()).nullish(),
  why: z.string().nullish(),
  source: z.string().nullish(),
});

const cut = (s: string, max: number) => s.trim().slice(0, max).trim();

/**
 * A reason that leans on a source of its own: a link, "et al.", or a year the way a reference
 * writes it ("(2009)", ", 2006"). The prompt forbids it; this makes sure none gets through.
 */
const CITATION = /https?:\/\/|www\.|\bet al\b|\(\s*(?:19|20)\d{2}[a-z]?\s*\)|,\s*(?:19|20)\d{2}\b/i;

const isStrategy = (v: unknown): v is StrategyId =>
  (STRATEGY_IDS as readonly unknown[]).includes(v);

/** The catalogue's strategies of a method, plus the planning strategies the model named. */
function strategiesOf(own: StrategyId[], named: unknown[] | null | undefined): StrategyId[] {
  const added = (named ?? []).filter(
    (s): s is StrategyId => isStrategy(s) && PLANNING_STRATEGIES.includes(s),
  );
  return STRATEGY_IDS.filter((s) => own.includes(s) || added.includes(s));
}

/** The sources this lesson can truthfully have. */
function sourcesFor({ data, brief, context }: MethodsInput, lesson: Activity): Set<WhySource> {
  const has: Record<Exclude<WhySource, "strategy">, boolean> = {
    goal: !!lesson.goal,
    outcome: lesson.outcomeIds.length > 0,
    assessment: testsOf(data, lesson).length > 0,
    wishes: !!brief.wishes,
    context: context.trim() !== "",
  };
  return new Set(WHY_SOURCES.filter((s) => s === "strategy" || has[s]));
}

/** Parses and checks the model's answer for the lesson of `input.brief`. */
export function parseMethodsProposal(raw: string, input: MethodsInput): MethodsParseResult {
  const lesson = lessonOf(input.data, input.brief.activityId);
  const parsed = RawMethods.safeParse(extractJson(raw));
  if (!lesson || !parsed.success) return { ok: false, error: "unparseable" };
  const allowed = sourcesFor(input, lesson);
  const max = COURSE_LIMITS.sessionMinutes.max;
  let clipped = false;
  const seen = new Set<string>();
  const checked: Omit<ProposedMethod, "key">[] = [];
  for (const item of parsed.data.methods) {
    const m = RawMethod.safeParse(item);
    const method = m.success ? getMethod(m.data.method) : undefined;
    if (!m.success || !method || seen.has(method.id)) {
      clipped = true;
      continue;
    }
    seen.add(method.id);
    const { minutes, source } = m.data;
    const note = m.data.note?.trim() ?? "";
    if (note.length > COURSE_LIMITS.methodNote) clipped = true;
    const strategies = strategiesOf(method.strategies, m.data.strategies);
    const why = cut(m.data.why ?? "", DESIGN_METHODS_LIMITS.why);
    const cited = CITATION.test(why);
    const sourced =
      !cited &&
      why !== "" &&
      (WHY_SOURCES as readonly unknown[]).includes(source) &&
      allowed.has(source as WhySource) &&
      (source !== "strategy" || strategies.length > 0);
    checked.push({
      methodId: method.id,
      ...(minutes && Number.isInteger(minutes) && minutes >= 1 && minutes <= max
        ? { minutes }
        : {}),
      ...(note ? { note: cut(note, COURSE_LIMITS.methodNote) } : {}),
      strategies,
      ...(why && !cited ? { why } : {}),
      ...(sourced ? { source: source as WhySource } : {}),
    });
  }
  if (checked.length > COURSE_LIMITS.lessonMethods) clipped = true;
  const methods = checked
    .slice(0, COURSE_LIMITS.lessonMethods)
    .map((m, i) => ({ key: `m${i + 1}`, ...m }));
  const rawNotes = parsed.data.notes?.trim() ?? "";
  if (rawNotes.length > DESIGN_METHODS_LIMITS.notes) clipped = true;
  const notes = cut(rawNotes, DESIGN_METHODS_LIMITS.notes);
  if (methods.length === 0) return { ok: false, error: "empty", ...(notes ? { notes } : {}) };
  const minutes = lessonMinutes(input.data, input.brief);
  const totalMinutes = methods.reduce((n, m) => n + (m.minutes ?? 0), 0);
  return {
    ok: true,
    proposal: {
      activityId: lesson.id,
      ...(minutes ? { lessonMinutes: minutes } : {}),
      methods,
      totalMinutes,
      overBy: minutes ? Math.max(0, totalMinutes - minutes) : 0,
      ...(notes ? { notes } : {}),
    },
    clipped,
  };
}

// ── Reading the teacher's choice ────────────────────────────────────────────

export interface MethodsSelection {
  activityId: string;
  methods: (Required<Pick<LessonMethod, "methodId" | "strategies">> &
    Pick<LessonMethod, "minutes" | "note"> & { pick: boolean })[];
}

const MethodKey = z.string().regex(/^m\d{1,2}$/);

/**
 * The review form: `id` is the lesson, `methodKey` lists the rows, each row's fields are
 * `<key>.<field>`, a ticked row has `<key>.pick`. The proposal is not stored, so every value is
 * checked again; whether a method is in the catalogue is up to `applyMethods`. `null` for
 * anything off.
 */
export function parseMethodsSelection(fd: FormData): MethodsSelection | null {
  const all = (name: string) => fd.getAll(name).filter((v): v is string => typeof v === "string");
  try {
    const keys = z.array(MethodKey).min(1).max(COURSE_LIMITS.lessonMethods).parse(all("methodKey"));
    if (new Set(keys).size !== keys.length) return null;
    return {
      activityId: Id.parse(one(fd, "id")),
      methods: keys.map((key) => {
        const minutes = optionalNumber(1, COURSE_LIMITS.sessionMinutes.max, true).parse(
          one(fd, `${key}.minutes`),
        );
        const note = optionalText(COURSE_LIMITS.methodNote).parse(one(fd, `${key}.note`));
        return {
          pick: fd.has(`${key}.pick`),
          methodId: Id.parse(one(fd, `${key}.method`)),
          ...(minutes !== undefined ? { minutes } : {}),
          ...(note ? { note } : {}),
          strategies: z
            .array(z.enum(STRATEGY_IDS))
            .max(STRATEGY_IDS.length)
            .parse(all(`${key}.strategies`)),
        };
      }),
    };
  } catch {
    return null;
  }
}

// ── Applying the choice ─────────────────────────────────────────────────────

export type ApplyMethodsResult =
  | { ok: true; data: CourseData; count: number }
  | { ok: false; error: "invalid" };

/**
 * Sets the ticked methods on the lesson, in the order of the form; what the lesson had is
 * replaced, and nothing ticked clears it. The stored course refuses a method that is not in the
 * catalogue.
 */
export function applyMethods(d: CourseData, s: MethodsSelection): ApplyMethodsResult {
  const picked = s.methods.filter((m) => m.pick);
  const ids = picked.map((m) => m.methodId);
  if (!lessonOf(d, s.activityId) || new Set(ids).size !== ids.length)
    return { ok: false, error: "invalid" };
  const methods = picked.map(({ pick, strategies, ...m }) => ({
    ...m,
    ...(strategies.length ? { strategies } : {}),
  }));
  const data = edit.updateActivity(d, s.activityId, {
    methods: methods.length ? methods : undefined,
  });
  if (!CourseDataSchema.safeParse(data).success) return { ok: false, error: "invalid" };
  return { ok: true, data, count: methods.length };
}
