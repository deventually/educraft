/**
 * Lesson mode, looking back (step L3): what a lesson took and what the teacher noted, as it is
 * kept with the lesson after "Rond de les af". Only the teacher's own words and readings of the
 * class, never a student. Pure; the repository re-parses every write with `LessonLookSchema`.
 */
import { z } from "zod";
import { ChoicesSchema, PROMPT_MAX, READINGS, TallySchema, VotesSchema } from "./live";
import { LABEL_MAX } from "./label";
import { type LessonRun, NOTE_MAX } from "./run";

const Reading = z.enum(READINGS);

export const LessonLookSchema = z
  .object({
    phases: z
      .array(
        z
          .object({
            methodId: z.string().min(1).max(80),
            plan: z.number().int().min(0).max(600),
            used: z.number().int().min(0).max(1440),
          })
          .strict(),
      )
      .max(20),
    minutes: z.number().int().min(0).max(1440),
    /** Who it was for, e.g. "batch 1". */
    label: z.string().min(1).max(LABEL_MAX).optional(),
    limit: z.number().int().min(1).max(600).optional(),
    notes: z.array(z.string().min(1).max(NOTE_MAX)).max(200),
    statements: z
      .array(
        z
          .object({
            text: z.string().min(1).max(PROMPT_MAX),
            first: Reading.optional(),
            again: Reading.optional(),
            votes: VotesSchema.optional(),
            choices: ChoicesSchema.optional(),
            tally: TallySchema.optional(),
          })
          .strict(),
      )
      .max(60),
  })
  .strict();

export type LessonLook = z.infer<typeof LessonLookSchema>;

const minutes = (seconds: number) => Math.round(seconds / 60);

/** The look of a run: statements only when the teacher read them or the class voted. */
export function lookOf(r: LessonRun): LessonLook {
  return {
    phases: r.phases.map((p) => ({ methodId: p.methodId, plan: p.plan, used: minutes(p.used) })),
    minutes: minutes(r.elapsed),
    ...(r.label ? { label: r.label } : {}),
    ...(r.limit ? { limit: r.limit } : {}),
    notes: r.notes.map((n) => n.text),
    statements: r.live.prompts
      .filter((p) => p.first || p.votes?.first || p.votes?.again || p.tally)
      .map((p) => ({
        text: p.text,
        ...(p.first ? { first: p.first } : {}),
        ...(p.again ? { again: p.again } : {}),
        ...(p.votes ? { votes: p.votes } : {}),
        ...(p.choices && p.tally ? { choices: p.choices, tally: p.tally } : {}),
      })),
  };
}

/** A phase that ran this many minutes over is worth planning longer next time. */
const OVER_MINUTES = 3;

/** What to come back to: statements that stayed mostly red, and phases that ran over. */
export function followUps(look: LessonLook) {
  return {
    red: look.statements.filter((s) => (s.again ?? s.first) === "red").map((s) => s.text),
    over: look.phases
      .filter((p) => p.used - p.plan >= OVER_MINUTES)
      .map((p) => ({ methodId: p.methodId, by: p.used - p.plan })),
  };
}
