/**
 * The internship and thesis track (P38): one track per student, under a code the teacher
 * chooses, alongside OnStage (BESLUIT-2026-11-12-11). Only redacted text and feedback are ever
 * stored, and a track is wiped after `purgeAfter`. The milestones are data; nothing branches on
 * a milestone. Not `.strict()`: later steps add optional fields without a migration.
 */
import { z } from "zod";
import { IsoDateSchema } from "~/lib/calendar/weeks";

const MILESTONE_IDS = [
  "start",
  "visits",
  "drafts",
  "final",
  "second-assessor",
  "final-interview",
  "onstage",
] as const;
export type MilestoneId = (typeof MILESTONE_IDS)[number];
export const MilestoneIdSchema = z.enum(MILESTONE_IDS);

export type MilestonePanel = "onstage" | "second-assessor" | "visits";

interface MilestoneTool {
  slug: string;
  label: { nl: string; en: string };
}

interface Milestone {
  id: MilestoneId;
  name: { nl: string; en: string };
  /** One line on what the teacher does at this milestone, on top of its panel. */
  intro: { nl: string; en: string };
  /** The tools that do this milestone's work; a result can be kept as a round. */
  tools?: readonly MilestoneTool[];
  /**
   * The working panel the milestone tab shows: the visits (P38.6), the second assessor's
   * comparison (P38.5) or the OnStage texts (P38.7).
   */
  panel?: MilestonePanel;
  /** Not every programme has it: never counted in the progress, never the next step. */
  optional?: true;
  /** P38.7: the tab where the teacher closes the track (and sees when it is wiped). */
  closes?: true;
}

export const MILESTONES: readonly Milestone[] = [
  {
    id: "start",
    name: { nl: "Start", en: "Start" },
    intro: {
      nl: "Toets het plan van aanpak aan de criteria, voordat de student begint.",
      en: "Check the plan of approach against the criteria before the student starts.",
    },
    tools: [
      {
        slug: "stage-assessment",
        label: { nl: "Plan van aanpak toetsen", en: "Check the plan of approach" },
      },
    ],
  },
  {
    id: "visits",
    name: { nl: "Bezoeken", en: "Visits" },
    intro: {
      nl: "Bereid een bezoek voor met vragen uit de criteria, en maak na afloop een verslag uit je steekwoorden.",
      en: "Prepare a visit with questions from the criteria, and afterwards turn your notes into a report.",
    },
    // P38.6: questions from the criteria; a report from notes that is never kept.
    tools: [
      { slug: "visit-prep", label: { nl: "Bezoek voorbereiden", en: "Prepare a visit" } },
      { slug: "visit-report", label: { nl: "Verslag uit steekwoorden", en: "Report from notes" } },
    ],
    panel: "visits",
  },
  {
    id: "drafts",
    name: { nl: "Concepten", en: "Drafts" },
    intro: {
      nl: "Een concept wordt helemaal beoordeeld, met je eerdere feedback uit dit traject erbij.",
      en: "A draft is assessed in full, with your earlier feedback from this track alongside.",
    },
    // A draft is assessed in full, with the track's earlier feedback along (like the final).
    tools: [
      {
        slug: "stage-assessment",
        label: { nl: "Concept beoordelen", en: "Assess the draft" },
      },
    ],
  },
  {
    id: "final",
    name: { nl: "Eindversie", en: "Final version" },
    intro: {
      nl: "De eindbeoordeling krijgt alle eerdere rondes mee, zodat je ziet wat er met je feedback is gedaan.",
      en: "The final assessment gets all earlier rounds along, so you see what was done with your feedback.",
    },
    // P38.4: opened from the track, the assessment gets the earlier feedback along.
    tools: [
      {
        slug: "stage-assessment",
        label: { nl: "Eindversie beoordelen", en: "Assess the final version" },
      },
    ],
  },
  {
    id: "second-assessor",
    name: { nl: "Tweede beoordelaar", en: "Second assessor" },
    intro: {
      nl: "Alleen als je opleiding met een tweede beoordelaar werkt. Deze mijlpaal telt niet mee in de voortgang.",
      en: "Only if your programme works with a second assessor. This milestone does not count towards the progress.",
    },
    // Mostly for a graduation internship; a teacher who has one uses the tab, else it waits.
    optional: true,
    panel: "second-assessor",
  },
  {
    id: "final-interview",
    name: { nl: "Eindgesprek", en: "Final interview" },
    intro: {
      nl: "Vragen per criterium vooraf, en na afloop een verslag uit je steekwoorden. Dat verslag wordt niet bewaard.",
      en: "Questions per criterion beforehand, and afterwards a report from your notes. That report is not kept.",
    },
    // An assessment on location right after the student's presentation: questions per
    // criterion beforehand, a report from the teacher's notes afterwards (never kept).
    tools: [
      {
        slug: "visit-prep",
        label: { nl: "Vragen voor het eindgesprek", en: "Questions for the final interview" },
      },
      {
        slug: "visit-report",
        label: { nl: "Verslag uit steekwoorden", en: "Report from notes" },
      },
    ],
  },
  {
    id: "onstage",
    name: { nl: "Klaar voor OnStage", en: "Ready for OnStage" },
    intro: {
      nl: "Per criterium de tekst die je in OnStage plakt, controleert en daar ondertekent. Daarna rond je het traject af.",
      en: "Per criterion the text you paste into OnStage, check and sign there. Then you close the track.",
    },
    // P38.7: per criterion the confirmed text to paste into OnStage; then close the track.
    panel: "onstage",
    closes: true,
  },
];

const TRACK_KINDS = ["internship", "thesis"] as const;
export type TrackKind = (typeof TRACK_KINDS)[number];

/** The `documentType` values of *Studentwerk beoordelen* that belong to each kind. */
const KIND_DOCUMENTS: Record<TrackKind, readonly string[]> = {
  internship: ["stageplan", "stageverslag", "stageverslag+onderzoeksverslag", "portfolio"],
  thesis: ["afstudeerscriptie", "onderzoeksverslag"],
};

/** Whether an assessment model (by its document types) fits a kind of track. */
export const fitsKind = (documentTypes: readonly string[], kind: TrackKind): boolean =>
  documentTypes.some((d) => KIND_DOCUMENTS[kind].includes(d));

const TRACK_LIMITS = {
  code: 40,
  /** A whole report, redacted in the browser (like a `document` field in `/api/stream`). */
  redactedText: 300_000,
  feedback: 60_000,
  criterion: 300,
  confirmed: 10_000,
} as const;

/** The teacher's choice when opening a track. The code is free text: the UI warns "no name". */
export const TrackInputSchema = z.object({
  code: z.string().trim().min(1).max(TRACK_LIMITS.code),
  kind: z.enum(TRACK_KINDS),
  courseId: z
    .string()
    .max(100)
    .nullish()
    .transform((v) => v ?? null),
  assessmentModelId: z
    .string()
    .max(100)
    .nullish()
    .transform((v) => v ?? null),
});
export type TrackInput = z.input<typeof TrackInputSchema>;

/** `skipped`: a milestone that does not apply (a thesis without visits) also counts as resolved. */
const MilestoneStatusSchema = z.enum(["open", "done", "skipped"]);

export const ConfirmedTextSchema = z.object({
  criterion: z.string().trim().min(1).max(TRACK_LIMITS.criterion),
  text: z.string().max(TRACK_LIMITS.confirmed),
});

export const TrackDataSchema = z.object({
  status: z.partialRecord(MilestoneIdSchema, MilestoneStatusSchema).default({}),
  /** Hand-in dates per milestone. */
  deadlines: z.partialRecord(MilestoneIdSchema, IsoDateSchema).default({}),
  /** P38.6: the dates of visits, sorted and once each; never what was said. */
  visits: z
    .array(IsoDateSchema)
    .max(50)
    .default([])
    .transform((v) => [...new Set(v)].sort()),
  /** P38.7: per criterion the text the teacher confirmed for OnStage, in the model's order. */
  onstage: z.array(ConfirmedTextSchema).max(60).default([]),
});
export type TrackData = z.infer<typeof TrackDataSchema>;

/** What a round keeps besides the redacted text: the feedback, never the report itself. */
export const RoundFeedbackSchema = z.object({
  text: z.string().trim().min(1).max(TRACK_LIMITS.feedback),
  /** P38.3: the improvement points of a feedforward round, numbered for the next round. */
  points: z
    .array(
      z.object({
        id: z.string().max(10),
        criterion: z.string().max(200),
        text: z.string().max(1_000),
      }),
    )
    .max(40)
    .optional(),
});
export type RoundFeedback = z.infer<typeof RoundFeedbackSchema>;

export const RoundInputSchema = z.object({
  milestone: MilestoneIdSchema,
  redactedText: z.string().max(TRACK_LIMITS.redactedText),
  feedback: RoundFeedbackSchema,
});
export type RoundInput = z.input<typeof RoundInputSchema>;
