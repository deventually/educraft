/**
 * Repository rule (Phase 1): all DB access goes through repositories; every
 * exported signature is `async` and returns a Promise (portability insurance);
 * no better-sqlite3 API is used outside `db.server.ts`; and every query is
 * scoped to its owning `userId` in the WHERE clause (never trust the client).
 */
import { randomUUID } from "node:crypto";
import { and, desc, eq, gte, inArray, or, sql } from "drizzle-orm";
import { getDb } from "../db.server";
import { courseLinks, generations, type GenerationRow } from "../schema.server";

export interface SaveGenerationInput {
  userId: string;
  toolSlug: string;
  stageId?: string | null;
  model: string;
  input: unknown;
  contextProfileId?: string | null;
  outputLanguage: string;
  outputMarkdown: string;
  /**
   * Going on from "Mijn werk": the work this continues. When it is the caller's own work of
   * this tool, the result becomes the next version of its entry; otherwise a new entry.
   */
  continues?: string;
}

export async function saveGeneration(input: SaveGenerationInput): Promise<GenerationRow> {
  const id = randomUUID();
  const entryId = input.continues
    ? await entryOf(input.userId, input.toolSlug, input.continues)
    : null;
  const row: GenerationRow = {
    id,
    userId: input.userId,
    toolSlug: input.toolSlug,
    stageId: input.stageId ?? null,
    model: input.model,
    inputJson: JSON.stringify(input.input ?? {}),
    contextProfileId: input.contextProfileId ?? null,
    outputLanguage: input.outputLanguage,
    outputMarkdown: input.outputMarkdown,
    createdAt: new Date(),
    entryId,
  };
  getDb().insert(generations).values(row).run();
  return row;
}

export interface UpsertChatGenerationInput {
  /** Stable client-side session id; doubles as the generation's primary key. */
  id: string;
  userId: string;
  toolSlug: string;
  stageId?: string | null;
  model: string;
  input: unknown;
  contextProfileId?: string | null;
  outputLanguage: string;
  /** Full chat transcript as Markdown (replaces the prior turn's transcript). */
  transcript: string;
  /** Going on from "Mijn werk": the chat this continues, as in `saveGeneration`. */
  continues?: string;
}

/**
 * Persist a chat session as a single generation row, keyed by its session id.
 * Each completed turn rewrites the same row with the full transcript so the
 * Projects page shows one entry per conversation, not one per message. The
 * original createdAt is preserved to keep list ordering stable across turns.
 */
export async function upsertChatGeneration(
  input: UpsertChatGenerationInput,
): Promise<GenerationRow> {
  const existing = await getGeneration(input.userId, input.id);
  const row: GenerationRow = {
    id: input.id,
    userId: input.userId,
    toolSlug: input.toolSlug,
    stageId: input.stageId ?? null,
    model: input.model,
    inputJson: JSON.stringify(input.input ?? {}),
    contextProfileId: input.contextProfileId ?? null,
    outputLanguage: input.outputLanguage,
    outputMarkdown: input.transcript,
    createdAt: existing?.createdAt ?? new Date(),
    entryId: existing
      ? existing.entryId
      : input.continues
        ? await entryOf(input.userId, input.toolSlug, input.continues)
        : null,
  };
  if (existing) {
    getDb()
      .update(generations)
      .set({
        toolSlug: row.toolSlug,
        stageId: row.stageId,
        model: row.model,
        inputJson: row.inputJson,
        contextProfileId: row.contextProfileId,
        outputLanguage: row.outputLanguage,
        outputMarkdown: row.outputMarkdown,
      })
      .where(and(eq(generations.id, input.id), eq(generations.userId, input.userId)))
      .run();
  } else {
    getDb().insert(generations).values(row).run();
  }
  return row;
}

export async function listGenerations(userId: string, limit?: number): Promise<GenerationRow[]> {
  // Belt-and-braces cap (Phase 5.6): clamp so a caller can never request an
  // unbounded result set. Per-user scoping already bounds realistic sizes.
  const capped = Math.min(limit ?? 50, 500);
  return getDb()
    .select()
    .from(generations)
    .where(eq(generations.userId, userId))
    .orderBy(desc(generations.createdAt))
    .limit(capped)
    .all();
}

/** The caller's latest work of one tool, newest first (the other steps of a run, P "verder gaan"). */
export async function listToolGenerations(
  userId: string,
  toolSlug: string,
  limit?: number,
): Promise<GenerationRow[]> {
  return getDb()
    .select()
    .from(generations)
    .where(and(eq(generations.userId, userId), eq(generations.toolSlug, toolSlug)))
    .orderBy(desc(generations.createdAt))
    .limit(Math.min(limit ?? 50, 500))
    .all();
}

export async function getGeneration(
  userId: string,
  id: string,
): Promise<GenerationRow | undefined> {
  return getDb()
    .select()
    .from(generations)
    .where(and(eq(generations.id, id), eq(generations.userId, userId)))
    .get();
}

/**
 * Generation counts per model over the last `days` days — how much a model is still
 * used, on the admin's models page. Not user-scoped by design (instance totals).
 */
export async function countGenerationsByModel(
  days = 30,
): Promise<{ model: string; count: number }[]> {
  const cutoff = new Date(Date.now() - days * 86_400_000);
  return getDb()
    .select({ model: generations.model, count: sql<number>`count(*)` })
    .from(generations)
    .where(gte(generations.createdAt, cutoff))
    .groupBy(generations.model)
    .all();
}

/**
 * The entry a piece of work belongs to, when `id` is the caller's own work of `toolSlug`, or
 * an entry that still has a version of it: a new result then becomes its next version.
 */
export async function entryOf(
  userId: string,
  toolSlug: string,
  id: string,
): Promise<string | null> {
  const row = getDb()
    .select({ id: generations.id, entryId: generations.entryId })
    .from(generations)
    .where(
      and(
        eq(generations.userId, userId),
        eq(generations.toolSlug, toolSlug),
        or(eq(generations.id, id), eq(generations.entryId, id)),
      ),
    )
    .get();
  return row ? (row.entryId ?? row.id) : null;
}

/** Deletes every version of the caller's entry `entryId`, with their course links. */
export async function deleteGenerationEntry(userId: string, entryId: string): Promise<void> {
  const ids = getDb()
    .select({ id: generations.id })
    .from(generations)
    .where(
      and(
        eq(generations.userId, userId),
        or(eq(generations.id, entryId), eq(generations.entryId, entryId)),
      ),
    )
    .all()
    .map((r) => r.id);
  if (ids.length === 0) return;
  getDb().transaction((tx) => {
    tx.delete(generations)
      .where(and(eq(generations.userId, userId), inArray(generations.id, ids)))
      .run();
    tx.delete(courseLinks)
      .where(and(eq(courseLinks.userId, userId), inArray(courseLinks.generationId, ids)))
      .run();
  });
}

/** Deletes the generation and its course links in one transaction. */
export async function deleteGeneration(userId: string, id: string): Promise<void> {
  getDb().transaction((tx) => {
    tx.delete(generations)
      .where(and(eq(generations.id, id), eq(generations.userId, userId)))
      .run();
    tx.delete(courseLinks)
      .where(and(eq(courseLinks.generationId, id), eq(courseLinks.userId, userId)))
      .run();
  });
}
