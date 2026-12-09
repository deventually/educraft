/**
 * The course graph (brief P20). Pure data: no server, no LLM, no sector.
 * learning outcome ──taught by──▶ activity, ──assessed by──▶ assessment.
 * Item ids are UUIDs that live in the JSON, so links survive reorder and rename.
 */
import type { BloomLevel } from "./bloom";
import type { PackFieldValue } from "~/lib/context/types";
import type { StrategyId } from "~/lib/methods/strategies";

export type { BloomLevel } from "./bloom";

export const ACTIVITY_KINDS = ["lesson", "assignment"] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];

/** Where a lesson takes place (design routes, step 4); absent means not said. */
/**
 * The size of a design (design routes, step 6): a course over weeks, or a workshop, a single
 * lesson or a single test without weeks. Absent means a course.
 */
export const COURSE_SIZES = ["course", "workshop", "lesson", "test"] as const;
export type CourseSize = (typeof COURSE_SIZES)[number];

export const LESSON_PLACES = ["on-site", "online"] as const;
export type LessonPlace = (typeof LESSON_PLACES)[number];

/**
 * Blended learning: a lesson can have a part before it (preparation, e.g. a knowledge clip) and
 * after it (follow-up), each with its own methods and place. Absent means the lesson is one part.
 */
export const BLENDED_PARTS = ["prepare", "followUp"] as const;
export type BlendedPartId = (typeof BLENDED_PARTS)[number];

export interface BlendedPart {
  methods?: LessonMethod[];
  place?: LessonPlace;
}

export const ASSESSMENT_KINDS = ["formative", "summative"] as const;
export type AssessmentKind = (typeof ASSESSMENT_KINDS)[number];

export interface LearningOutcome {
  id: string;
  text: string;
  bloom?: BloomLevel;
  /**
   * Tags from the pack of the course's context profile (P21.6), keyed by `PackField.key`,
   * e.g. `{ beheersingsniveau: 3 }`. No pack → no tags. An import never sets them.
   */
  packTags?: Record<string, PackFieldValue>;
  /** Success criteria (succescriteria), each with an optional code such as "S-An 1.1". */
  criteria?: SuccessCriterion[];
}

export interface SuccessCriterion {
  code?: string;
  text: string;
}

export interface Activity {
  id: string;
  title: string;
  /** Relative week 1..n (no dates in P20). */
  week?: number;
  kind: ActivityKind;
  /** What the student can do after this lesson, in one sentence. Optional. */
  goal?: string;
  outcomeIds: string[];
  /** Planned study hours for this activity. */
  hours?: number;
  /** The discipline that teaches it, when the course has disciplines. */
  disciplineId?: string;
  /** What happens in the lesson, in order: methods from the catalogue (`~/lib/methods`). */
  methods?: LessonMethod[];
  /** On site or online, per lesson (step 4); absent means not said. */
  place?: LessonPlace;
  /** What students do before the lesson (blended); absent means no preparation. */
  prepare?: BlendedPart;
  /** What students do after the lesson (blended); absent means no follow-up. */
  followUp?: BlendedPart;
  /** Switched off for now: on the board, grey, and nowhere else (`activePart`). Absent = active. */
  inactive?: boolean;
  /** The workshop it came in with (`CourseData.blocks`, deel 6); absent is a card of its own. */
  blockId?: string;
  /** Where this copy comes from (deel 7); absent for a card made here or moved here. */
  copiedFrom?: CopyOrigin;
}

/** One method in a lesson: a catalogue id, never free text (BESLUIT-2026-11-30-6). */
export interface LessonMethod {
  methodId: string;
  minutes?: number;
  /** What it is about in this lesson, in a few words ("over de ERD's van week 1"). */
  note?: string;
  /** The learning strategies it uses here; absent means none named. */
  strategies?: StrategyId[];
  /**
   * Statements prepared for this phase of the lesson (lesson mode): there every time the lesson
   * is given, for every group. Absent means none.
   */
  prompts?: PreparedPrompt[];
}

/** A statement prepared with the lesson; without own answers the class votes with colours. */
export interface PreparedPrompt {
  text: string;
  choices?: string[];
  /** Own words with the colours; a colour without one keeps its standard words. */
  words?: { green?: string; mixed?: string; red?: string };
}

/**
 * A subject within a module (e.g. Webtech, Hardware), optional: not every programme works
 * this way. Its hours per week split over its lessons in a week.
 */
export interface Discipline {
  id: string;
  name: string;
  teacher?: string;
  hoursPerWeek?: number;
}

export interface AssessmentCoverage {
  outcomeId: string;
  bloom?: BloomLevel;
}

export const ITEM_FORMATS = ["multiple-choice", "open", "other"] as const;
export type ItemFormat = (typeof ITEM_FORMATS)[number];

/** One question of an assessment (brief P26, 26.1): the row of a question-level matrix. */
export interface AssessmentItem {
  id: string;
  /** "1", "2a", "V3" … */
  label: string;
  outcomeId: string;
  bloom?: BloomLevel;
  format?: ItemFormat;
  points?: number;
}

export const GRADINGS = ["grade", "pass-fail"] as const;
export type Grading = (typeof GRADINGS)[number];

/**
 * One part of a test (onderdeel): what the student makes or does, the outcomes it shows, and
 * the criteria for a pass and a fail. The rows of the blueprint and the marking model.
 */
export interface AssessmentPart {
  id: string;
  title: string;
  outcomeIds: string[];
  /** % of the test. */
  weight?: number;
  /** A knock-out: without a pass here the whole test fails. */
  knockOut?: boolean;
  /** What a pass looks like (voldoende); one criterion per line. */
  pass?: string;
  /** What a fail looks like (onvoldoende); empty means "does not meet the pass criteria". */
  fail?: string;
}

export interface Assessment {
  id: string;
  title: string;
  week?: number;
  kind: AssessmentKind;
  /** % of the final grade; only summative weights count. */
  weight?: number;
  /**
   * Taken under supervision (an exam hall, an oral), or not (work done at home). Absent = the
   * teacher did not say. Reviewers use it to judge how easily a student can hand the work to AI.
   */
  supervised?: boolean;
  coverage: AssessmentCoverage[];
  /** Planned study hours for this assessment. */
  hours?: number;
  /** The question-level matrix. When present (non-empty) it is the source of coverage. */
  items?: AssessmentItem[];
  /** The form of the test as the school names it, e.g. "Schriftelijk", "Andere wijze". */
  form?: string;
  /** Who owns the test (toetseigenaar). */
  owner?: string;
  grading?: Grading;
  /** The pass mark (cesuur) in %. */
  passMark?: number;
  /** Conditions for a pass (voorwaarden), one per entry. */
  conditions?: string[];
  /** How and when a resit works (herkansing). */
  resit?: string;
  /** How the test is taken (afname): place, aids, AI. */
  conduct?: string;
  parts?: AssessmentPart[];
  /** The teacher's own notes on the test analysis, for the test dossier (P35.2). */
  analysisNote?: string;
  /** Switched off for now: on the board, grey, and nowhere else (`activePart`). Absent = active. */
  inactive?: boolean;
  /** The workshop it came in with (`CourseData.blocks`, deel 6); absent is a card of its own. */
  blockId?: string;
  /** Where this copy comes from (deel 7); absent for a card made here or moved here. */
  copiedFrom?: CopyOrigin;
}

/** How a course meets; option values are stable slugs, never shown. */
export const DELIVERY_MODES = ["in-person", "online", "hybrid"] as const;
export type DeliveryMode = (typeof DELIVERY_MODES)[number];

/**
 * The course's rhythm, filled in once (all optional): the course design wizard and the tools
 * opened from a lesson read it. Generic on purpose: schools and programmes differ.
 */
export interface CourseSchedule {
  weeks?: number;
  sessionsPerWeek?: number;
  /** Length of one teaching session in minutes. */
  sessionMinutes?: number;
  groupSize?: number;
  deliveryMode?: DeliveryMode;
}

/** The design and card a copy was made from, and the day (`YYYY-MM-DD`); see `origin.ts`. */
export interface CopyOrigin {
  designId: string;
  cardId?: string;
  name: string;
  at: string;
}

/**
 * A workshop that went into a course as one block (Ontwerpen per vorm, deel 6): its name over
 * its cards, and its schedule, so "Losmaken" makes the same workshop of it again.
 */
export interface CardBlock {
  id: string;
  name: string;
  schedule?: Pick<CourseSchedule, "sessionMinutes" | "groupSize" | "deliveryMode">;
}

export const IMPROVEMENT_STATUSES = ["open", "done"] as const;
export const IMPROVEMENT_SOURCES = ["evaluation", "teacher"] as const;
export const IMPROVEMENT_PLACE_KINDS = ["outcome", "activity", "assessment"] as const;

/** Where in the course an improvement belongs: the whole course, or one item by its id. */
export type ImprovementPlace =
  | { kind: "course" }
  | { kind: (typeof IMPROVEMENT_PLACE_KINDS)[number]; id: string };

/**
 * One improvement for the next run (brief P33.1): written by the teacher, or accepted from a
 * course evaluation. Advice for the teacher, never a change to the course itself. The teacher
 * writes it in one language, so it is plain text, not `LocalizedText`.
 */
export interface Improvement {
  id: string;
  text: string;
  place: ImprovementPlace;
  status: (typeof IMPROVEMENT_STATUSES)[number];
  source: (typeof IMPROVEMENT_SOURCES)[number];
  /** The run it comes from: the course's study year and semester or period at the time. */
  run?: { studyYear?: string; phase?: string };
}

/** Hours of study per EC (WHW art. 7.4: one EC is 28 hours). */
export const HOURS_PER_EC = 28;

export interface CourseData {
  /** A workshop, single lesson or single test; absent is a course over weeks. */
  size?: CourseSize;
  /** The module code (modulecode), e.g. "HELWO". */
  code?: string;
  /** The study year, e.g. "2026-2027". */
  studyYear?: string;
  /** The study phase (studiefase), e.g. "Propedeuse, semester 1". */
  phase?: string;
  /** The module leader (moduleleider). */
  leader?: string;
  /** The examiners (examinator(en)) of the module. */
  examiners?: string;
  /** What the module is about (inhoudelijke beschrijving); paragraphs split by a blank line. */
  description?: string;
  /** The literature for the module handbook (modulehandleiding), one item per line. */
  literature?: string;
  /** Study load of the whole course in EC. */
  ec?: number;
  /** ISO date (`YYYY-MM-DD`); week 1 is the week that holds it (P22.1). */
  startDate?: string;
  schedule?: CourseSchedule;
  disciplines?: Discipline[];
  /** Workshops placed in this course as one block each (deel 6); their cards name the block. */
  blocks?: CardBlock[];
  outcomes: LearningOutcome[];
  activities: Activity[];
  assessments: Assessment[];
  /**
   * Improvements for the next run (P33.1). A place whose item was removed reads as the whole
   * course (`improvementPlace`); a copy for a new run takes only the open ones.
   */
  improvements?: Improvement[];
}
