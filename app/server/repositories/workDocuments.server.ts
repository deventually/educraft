/**
 * Originals of student work a teacher keeps with a piece of work in "Mijn werk", so going on
 * in the tool brings the report and the names back (BESLUIT-2026-12-01-2). Every query is
 * scoped to the owning `userId`; everything is sealed (`studentWorkSeal.server`). Kept per
 * entry, so every version of the work has them; gone with the work, its track and the account.
 */
import { randomUUID } from "node:crypto";
import { and, eq, isNotNull, isNull, lte, or } from "drizzle-orm";
import { getDb } from "../db.server";
import { generations, supervisionTracks, workDocuments } from "../schema.server";
import { openStudentWork, sealStudentWork } from "../studentWorkSeal.server";

export interface KeptFile {
  field: string;
  name: string;
  type: string;
  bytes: Uint8Array;
}

/** What is kept with a piece of work: the files (without their content) and the names. */
export interface KeptWork {
  files: { id: string; field: string; name: string; type: string }[];
  codes: Record<string, string> | null;
}

/** The entry of the caller's own work `id`, or null. */
function ownEntry(userId: string, id: string): string | null {
  const row = getDb()
    .select({ id: generations.id, entryId: generations.entryId })
    .from(generations)
    .where(and(eq(generations.userId, userId), eq(generations.id, id)))
    .get();
  return row ? (row.entryId ?? row.id) : null;
}

/** The caller's own open track, or null. */
function ownOpenTrack(userId: string, trackId: string | undefined): string | null {
  if (!trackId) return null;
  const row = getDb()
    .select({ id: supervisionTracks.id })
    .from(supervisionTracks)
    .where(
      and(
        eq(supervisionTracks.id, trackId),
        eq(supervisionTracks.userId, userId),
        isNull(supervisionTracks.closedAt),
      ),
    )
    .get();
  return row?.id ?? null;
}

/** The track the caller's kept work of `entryId` already goes with, if any. */
function trackOf(userId: string, entryId: string): string | null {
  const row = getDb()
    .select({ trackId: workDocuments.trackId })
    .from(workDocuments)
    .where(
      and(
        eq(workDocuments.userId, userId),
        eq(workDocuments.entryId, entryId),
        isNotNull(workDocuments.trackId),
      ),
    )
    .get();
  return row?.trackId ?? null;
}

/**
 * The teacher keeps a result in their own open track: what is kept with that work goes with
 * the track from now on (deleted with it, or wiped after its retention).
 */
export async function linkWorkDocumentsToTrack(
  userId: string,
  generationId: string,
  trackId: string,
): Promise<void> {
  const entryId = ownEntry(userId, generationId);
  const track = ownOpenTrack(userId, trackId);
  if (!entryId || !track) return;
  getDb()
    .update(workDocuments)
    .set({ trackId: track })
    .where(and(eq(workDocuments.userId, userId), eq(workDocuments.entryId, entryId)))
    .run();
}

const encode = (text: string) => new TextEncoder().encode(text);

/**
 * Keep the originals (replacing earlier ones) and the names with the caller's own work
 * `generationId`. A track counts only when it is the caller's own open one. False when the
 * work is not the caller's.
 */
export async function keepWorkDocuments(
  userId: string,
  generationId: string,
  input: { files?: KeptFile[]; codes?: Record<string, string>; trackId?: string },
): Promise<boolean> {
  const entryId = ownEntry(userId, generationId);
  if (!entryId) return false;
  // A track once given stays: kept again without it, the work still goes with that track.
  const trackId = ownOpenTrack(userId, input.trackId) ?? trackOf(userId, entryId);
  const createdAt = new Date();
  const of = (kind: string) =>
    and(
      eq(workDocuments.userId, userId),
      eq(workDocuments.entryId, entryId),
      eq(workDocuments.kind, kind),
    );
  const rows = [
    ...(input.files ?? []).map((f) => ({
      kind: "file",
      field: f.field,
      name: f.name,
      mimeType: f.type,
      sealed: sealStudentWork(f.bytes),
    })),
    ...(input.codes && Object.keys(input.codes).length > 0
      ? [
          {
            kind: "codes",
            field: "",
            name: "",
            mimeType: "application/json",
            sealed: sealStudentWork(encode(JSON.stringify(input.codes))),
          },
        ]
      : []),
  ];
  getDb().transaction((tx) => {
    if (input.files?.length) tx.delete(workDocuments).where(of("file")).run();
    if (input.codes) tx.delete(workDocuments).where(of("codes")).run();
    for (const row of rows)
      tx.insert(workDocuments)
        .values({
          ...row,
          sealed: Buffer.from(row.sealed),
          id: randomUUID(),
          userId,
          entryId,
          trackId,
          createdAt,
        })
        .run();
  });
  return true;
}

/** What is kept with the caller's own work `generationId` (any version); null when not theirs. */
export async function workDocumentsFor(
  userId: string,
  generationId: string,
): Promise<KeptWork | null> {
  const entryId = ownEntry(userId, generationId);
  if (!entryId) return null;
  const rows = getDb()
    .select()
    .from(workDocuments)
    .where(and(eq(workDocuments.userId, userId), eq(workDocuments.entryId, entryId)))
    .all();
  const codes = rows.find((r) => r.kind === "codes");
  return {
    files: rows
      .filter((r) => r.kind === "file")
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map((r) => ({ id: r.id, field: r.field, name: r.name, type: r.mimeType })),
    codes: codes
      ? (JSON.parse(new TextDecoder().decode(openStudentWork(codes.sealed))) as Record<
          string,
          string
        >)
      : null,
  };
}

/** One kept original of the caller's, opened; null when not theirs. */
export async function openWorkDocument(
  userId: string,
  id: string,
): Promise<{ name: string; type: string; bytes: Uint8Array } | null> {
  const row = getDb()
    .select()
    .from(workDocuments)
    .where(
      and(
        eq(workDocuments.userId, userId),
        eq(workDocuments.id, id),
        eq(workDocuments.kind, "file"),
      ),
    )
    .get();
  return row ? { name: row.name, type: row.mimeType, bytes: openStudentWork(row.sealed) } : null;
}

/** Forgets what is kept with the caller's entry once none of its versions is left. */
export async function forgetDocumentsOfGoneWork(userId: string, entryId: string): Promise<void> {
  const db = getDb();
  const left = db
    .select({ id: generations.id })
    .from(generations)
    .where(
      and(
        eq(generations.userId, userId),
        or(eq(generations.id, entryId), eq(generations.entryId, entryId)),
      ),
    )
    .get();
  if (left) return;
  db.delete(workDocuments)
    .where(and(eq(workDocuments.userId, userId), eq(workDocuments.entryId, entryId)))
    .run();
}

/** Kept student work in no track stays this long after it was kept (BESLUIT-2026-12-01-3). */
const LOOSE_KEEP_MS = 365 * 24 * 60 * 60 * 1000;

/**
 * Wipes kept student work that belongs to no track once a year has passed since it was kept;
 * work in a track goes with the track. The one call without an owner, for the daily retention
 * task (`trackRetention.server.ts`). How many items went.
 */
export async function purgeOldWorkDocuments(now: Date): Promise<number> {
  if (Number.isNaN(now.getTime())) throw new Error("Invalid date");
  return getDb()
    .delete(workDocuments)
    .where(
      and(
        isNull(workDocuments.trackId),
        lte(workDocuments.createdAt, new Date(now.getTime() - LOOSE_KEEP_MS)),
      ),
    )
    .run().changes;
}
