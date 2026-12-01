/** Where a track stands, derived from its data alone (no I/O, no AI). */
import { MILESTONES, type MilestoneId, MilestoneIdSchema, type TrackData } from "./schema";

interface TrackState {
  data: TrackData;
  closedAt: Date | null;
}

const resolved = (data: TrackData, id: MilestoneId) => {
  const s = data.status[id];
  return s === "done" || s === "skipped";
};

const required = MILESTONES.filter((m) => !m.optional);

export function progress(track: TrackState): { resolved: number; total: number } {
  return {
    resolved: required.filter((m) => resolved(track.data, m.id)).length,
    total: required.length,
  };
}

/** The first required milestone still open, with its hand-in date; null when closed or all resolved. */
export function nextStep(track: TrackState): { milestone: MilestoneId; due: string | null } | null {
  if (track.closedAt) return null;
  const open = required.find((m) => !resolved(track.data, m.id));
  return open ? { milestone: open.id, due: track.data.deadlines[open.id] ?? null } : null;
}

/** The milestone that closes the track (P38.7): shown when nothing is left to do. */
const closing = MILESTONES.find((m) => m.closes)?.id ?? "onstage";

/**
 * Which milestone the track page opens: the one asked for in the URL, else the next step, else
 * the one where the track is closed.
 */
export function openMilestone(track: TrackState, requested: string | null): MilestoneId {
  const asked = MilestoneIdSchema.safeParse(requested);
  if (asked.success) return asked.data;
  return nextStep(track)?.milestone ?? closing;
}
