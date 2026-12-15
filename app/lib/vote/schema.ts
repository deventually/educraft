/**
 * Live voting (BESLUIT-2026-12-08-1): what the teacher page and a student's ballot may send,
 * validated at the boundary.
 */
import { z } from "zod";
import { PROMPT_MAX, READINGS } from "~/lib/lessonMode/live";
import { WordsSchema } from "./words";
import { CHOICE_MAX, CHOICES_MAX } from "./choices";
import { readVoteCode } from "./code";

const Code = z
  .string()
  .max(20)
  .transform((raw, ctx) => {
    const code = readVoteCode(raw);
    if (code) return code;
    ctx.addIssue({ code: "custom", message: "not a vote code" });
    return z.NEVER;
  });

const Question = z
  .object({
    id: z.string().regex(/^[0-9:]{1,20}$/),
    text: z.string().trim().min(1).max(PROMPT_MAX),
    choices: z.array(z.string().trim().min(1).max(CHOICE_MAX)).min(2).max(CHOICES_MAX).optional(),
    words: WordsSchema.optional(),
  })
  .strict();

/** The teacher page: open the room of a running lesson, ask, stop, show the totals, close. */
export const TeacherVoteSchema = z.discriminatedUnion("intent", [
  z.object({ intent: z.literal("open"), key: z.string().min(1).max(200) }),
  z.object({ intent: z.literal("ask"), code: Code, question: Question }),
  z.object({ intent: z.literal("stop"), code: Code }),
  z.object({ intent: z.literal("reveal"), code: Code, on: z.boolean() }),
  z.object({ intent: z.literal("close"), code: Code }),
]);

/** A student's vote: the statement it is for, their browser's random id, a colour or answer. */
export const CastSchema = z.object({
  question: z.string().regex(/^[0-9:]{1,20}$/),
  voter: z.string().uuid(),
  choice: z.union([z.enum(READINGS), z.string().regex(/^[0-5]$/)]),
});
