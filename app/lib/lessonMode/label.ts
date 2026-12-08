/**
 * The label of one time a lesson is given, e.g. "batch 1" (BESLUIT-2026-12-08-1). Free text, no
 * group to manage: the same lesson can run for two labels side by side, each with its own run,
 * presenter screen and voting room, and is kept with its label. Never names of students.
 */
export const LABEL_MAX = 40;

export function readLabel(raw: string | null | undefined): string | null {
  const label = (raw ?? "").replace(/\s+/g, " ").trim().slice(0, LABEL_MAX).trim();
  return label || null;
}
