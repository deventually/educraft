/**
 * Titles the teacher gives a piece of work in "Mijn werk" (all its versions). Every query is
 * scoped to the owning `userId`; a title goes only on the caller's own work.
 */
import { and, eq, or } from "drizzle-orm";
import { getDb } from "../db.server";
import { generations, workTitles } from "../schema.server";

/** The longest title kept; longer is cut. */
const MAX_TITLE = 120;

/** The caller's own titles, by entry. */
export async function listWorkTitles(userId: string): Promise<Record<string, string>> {
  const rows = getDb().select().from(workTitles).where(eq(workTitles.userId, userId)).all();
  return Object.fromEntries(rows.map((r) => [r.entryId, r.title]));
}

/**
 * Name the caller's piece of work `entryId`; an empty title goes back to the chosen one.
 * False when it is not the caller's work.
 */
export async function setWorkTitle(
  userId: string,
  entryId: string,
  title: string,
): Promise<boolean> {
  const db = getDb();
  const own = db
    .select({ id: generations.id })
    .from(generations)
    .where(
      and(
        eq(generations.userId, userId),
        or(eq(generations.id, entryId), eq(generations.entryId, entryId)),
      ),
    )
    .get();
  if (!own) return false;
  const clean = title.trim().slice(0, MAX_TITLE);
  const mine = and(eq(workTitles.userId, userId), eq(workTitles.entryId, entryId));
  if (!clean) {
    db.delete(workTitles).where(mine).run();
    return true;
  }
  db.insert(workTitles)
    .values({ userId, entryId, title: clean, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: [workTitles.userId, workTitles.entryId],
      set: { title: clean, updatedAt: new Date() },
    })
    .run();
  return true;
}

/** Forgets the caller's title of `entryId` once none of its versions is left. */
export async function forgetTitleOfGoneWork(userId: string, entryId: string): Promise<void> {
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
  db.delete(workTitles)
    .where(and(eq(workTitles.userId, userId), eq(workTitles.entryId, entryId)))
    .run();
}
