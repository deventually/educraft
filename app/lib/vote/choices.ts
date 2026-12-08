/**
 * Live voting (BESLUIT-2026-12-08-1): a statement's own answers. Without them the class votes
 * with the colours (green, orange, red), the default; with them ("Ja / Nee", "1NF / 2NF / 3NF")
 * each answer is counted by its place and shown with a letter, without colours.
 */
import { READINGS } from "~/lib/lessonMode/live";

export const CHOICES_MAX = 6;
export const CHOICE_MAX = 60;

/** The answers in what the teacher typed, one per line; null when fewer than two. */
export function readChoices(raw: string): string[] | null {
  const seen = new Set<string>();
  const choices: string[] = [];
  for (const line of raw.split("\n")) {
    const choice = line.replace(/\s+/g, " ").trim().slice(0, CHOICE_MAX).trim();
    const same = choice.toLowerCase();
    if (!choice || seen.has(same)) continue;
    seen.add(same);
    choices.push(choice);
    if (choices.length === CHOICES_MAX) break;
  }
  return choices.length >= 2 ? choices : null;
}

/** What a vote is counted under: the colours, or the place of an own answer. */
export const choiceKeys = (choices: readonly string[] | undefined | null): string[] =>
  choices ? choices.map((_, i) => String(i)) : [...READINGS];

export const letterOf = (i: number) => String.fromCharCode(65 + i);
