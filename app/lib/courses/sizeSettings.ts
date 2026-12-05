/**
 * What the settings of a design hold per form (design routes, step 6), in one place: a course
 * everything; a workshop and a single lesson what a one-off needs (its length and group, the
 * work made for it, sharing); a single test what an examination needs (study year, examiners,
 * BKE evidence). The settings tab, the schedule, the copy and the change of form read this, so no
 * screen branches on the size. Pure, no AI.
 */
import type { CourseRun } from "./newRun";
import { sizeShape } from "./size";
import type { CourseData, CourseSchedule, CourseSize } from "./types";

/** The fields of the details form beyond the name, the context and the form itself. */
type DetailField = "ec" | "startDate" | "studyYear" | "examiners";

/** The blocks below the details and the schedule, in the order of the page. */
const SECTIONS = [
  "disciplines",
  "moduleGuide",
  "evidence",
  "linkedWork",
  "programmes",
  "sharing",
  "members",
] as const;
type SettingsSection = (typeof SECTIONS)[number];

interface SizeSettings {
  details: readonly DetailField[];
  /** The schedule fields; none leaves the schedule out. */
  schedule: readonly (keyof CourseSchedule)[];
  sections: readonly SettingsSection[];
  /** What the copy for a next time asks besides its name. */
  copy: readonly (keyof CourseRun)[];
}

const ONE_OFF = {
  details: [],
  schedule: ["sessionMinutes", "groupSize", "deliveryMode"],
  copy: [],
} as const;

const SETTINGS: Record<CourseSize, SizeSettings> = {
  course: {
    details: ["ec", "startDate"],
    schedule: ["weeks", "sessionsPerWeek", "sessionMinutes", "groupSize", "deliveryMode"],
    sections: SECTIONS,
    copy: ["studyYear", "phase", "startDate"],
  },
  workshop: { ...ONE_OFF, sections: ["linkedWork", "sharing", "members"] },
  // Sharing with the team is enough for one lesson.
  lesson: { ...ONE_OFF, sections: ["linkedWork", "sharing"] },
  test: {
    details: ["studyYear", "examiners"],
    schedule: [],
    // Linked work stays: a test matrix made with a tool becomes the test's questions there.
    sections: ["evidence", "linkedWork", "sharing", "members"],
    copy: ["studyYear"],
  },
};

export function sizeSettings(size: CourseSize | undefined): SizeSettings {
  return SETTINGS[size ?? "course"];
}

/** What a design already holds in the blocks a form may leave out. */
type Held = Record<"disciplines" | "members" | "programmes", boolean>;

/**
 * The blocks of the settings tab: those of the form, and any other that still holds something
 * (an older design, or one that changed form), so it can be emptied and nothing goes out of sight.
 */
export function settingsSections(size: CourseSize | undefined, held: Held): SettingsSection[] {
  const own = sizeSettings(size).sections;
  const holds: Partial<Record<SettingsSection, boolean>> = held;
  return SECTIONS.filter((s) => own.includes(s) || holds[s] === true);
}

/** Why a design cannot change to a form (yet): what has to go first. */
type SizeRefusal = "tests" | "lessons" | "oneCard" | "programmes";

/** A single lesson or test is one card; a second makes it a workshop. */
const ONE_CARD: readonly CourseSize[] = ["lesson", "test"];

/**
 * What stands in the way of changing `data` to the form `to`, in the order to clear it; none means
 * it fits. Nothing it holds may go out of sight: a single lesson has no tests, a single test no
 * lessons, each holds one card, and only a course sits in a programme or learning line.
 */
export function sizeRefusals(
  data: CourseData,
  where: { placed: boolean },
  to: CourseSize,
): SizeRefusal[] {
  const shape = sizeShape(to);
  // The cards the form keeps; the others are refused above.
  const kept =
    (shape.lessons ? data.activities.length : 0) + (shape.tests ? data.assessments.length : 0);
  const refusals: (SizeRefusal | false)[] = [
    !shape.tests && data.assessments.length > 0 && "tests",
    !shape.lessons && data.activities.length > 0 && "lessons",
    ONE_CARD.includes(to) && kept > 1 && "oneCard",
    where.placed && !sizeSettings(to).sections.includes("programmes") && "programmes",
  ];
  return refusals.filter((r): r is SizeRefusal => r !== false);
}
