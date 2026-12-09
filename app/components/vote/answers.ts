/**
 * Live voting (BESLUIT-2026-12-08-1): the answers of a statement as the class sees them. The
 * colours by default, each with its words (the standard ones, or the statement's own); own answers with a letter, no colour.
 */
import { type ColourWords, READINGS, type Reading } from "~/lib/lessonMode/live";
import { letterOf } from "~/lib/vote/choices";
import type { Messages } from "~/lib/i18n";

const VOTE_COLOUR: Record<Reading, string> = {
  green: "bg-green-600",
  mixed: "bg-amber-400",
  red: "bg-red-600",
};

export interface Answer {
  /** What it is counted under: a colour, or the place of an own answer. */
  key: string;
  label: string;
  /** The colour's swatch, never alone; own answers have a letter instead. */
  colour?: string;
  letter?: string;
}

export function answersOf(
  choices: readonly string[] | null | undefined,
  m: Messages["vote"],
  words?: ColourWords | null,
): Answer[] {
  return choices
    ? choices.map((label, i) => ({ key: String(i), label, letter: letterOf(i) }))
    : READINGS.map((r) => ({ key: r, label: words?.[r] ?? m.choices[r], colour: VOTE_COLOUR[r] }));
}
