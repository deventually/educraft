/**
 * Lessons as they were given in lesson mode (step L3). Repository rule: async, every query
 * scoped to the teacher who gave the lesson (`userId`) in the WHERE clause, every write re-parsed
 * with `LessonLookSchema`. `deleteCourse` and `deleteUserCascade` remove them. The caller
 * checks first that the teacher may open the course. One exception to "own runs only"
 * (BESLUIT-2026-12-09-1): `colleagueNotes` gives the course's owner and editors the notes a
 * colleague ticked to share, scoped to the course's people in the WHERE clause.
 */
import { randomUUID } from "node:crypto";
import { and, desc, eq, ne, or, sql } from "drizzle-orm";
import { getDb } from "../db.server";
import { courses, lessonRuns, users } from "../schema.server";
import { courseRoles } from "./courseRoles.server";
import { type LessonLook, LessonLookSchema } from "~/lib/lessonMode/look";

export interface LessonRunRecord {
  id: string;
  look: LessonLook;
  createdAt: Date;
  /** Which notes (indices into `look.notes`) the course's other editors see. */
  shared: number[];
}

/** Indices that point at a note, each once, in order. */
function sharedOf(raw: unknown, notes: number): number[] {
  if (!Array.isArray(raw)) return [];
  const ok = raw.filter((i): i is number => Number.isInteger(i) && i >= 0 && i < notes);
  return [...new Set(ok)].sort((a, b) => a - b);
}

function parseShared(json: string, notes: number): number[] {
  try {
    return sharedOf(JSON.parse(json), notes);
  } catch {
    return [];
  }
}

export async function saveLessonRun(
  userId: string,
  courseId: string,
  lessonId: string,
  look: LessonLook,
  share: number[] = [],
): Promise<LessonRunRecord> {
  const parsed = LessonLookSchema.parse(look);
  const shared = sharedOf(share, parsed.notes.length);
  const row = {
    id: randomUUID(),
    userId,
    courseId,
    lessonId,
    lookJson: JSON.stringify(parsed),
    sharedJson: JSON.stringify(shared),
    createdAt: new Date(),
  };
  getDb().insert(lessonRuns).values(row).run();
  return { id: row.id, look, createdAt: row.createdAt, shared };
}

/**
 * The teacher shares one note of their own kept run with the course's other editors, or takes
 * it back. False (nothing written) when the run is not theirs or the note does not exist.
 */
export async function setNoteShared(
  userId: string,
  runId: string,
  note: number,
  shared: boolean,
): Promise<boolean> {
  const own = and(eq(lessonRuns.id, runId), eq(lessonRuns.userId, userId));
  const row = getDb().select().from(lessonRuns).where(own).get();
  if (!row) return false;
  const look = LessonLookSchema.safeParse(JSON.parse(row.lookJson));
  if (!look.success || !Number.isInteger(note) || note < 0 || note >= look.data.notes.length)
    return false;
  const now = parseShared(row.sharedJson, look.data.notes.length).filter((i) => i !== note);
  const next = sharedOf(shared ? [...now, note] : now, look.data.notes.length);
  getDb()
    .update(lessonRuns)
    .set({ sharedJson: JSON.stringify(next) })
    .where(own)
    .run();
  return true;
}

/** One colleague's kept time of a lesson, with only the notes they shared. */
export interface ColleagueNotes {
  author: string;
  label?: string;
  at: Date;
  notes: string[];
}

/** How many colleagues' times the teacher page shows. */
const COLLEAGUES_MAX = 20;

/**
 * Notes colleagues shared on this lesson, newest first, for the course's owner and editors
 * (members or through a linked team). Never the caller's own runs, never a note that was
 * not ticked.
 */
export async function colleagueNotes(
  userId: string,
  courseId: string,
  lessonId: string,
): Promise<ColleagueNotes[]> {
  const rows = getDb()
    .select({ row: lessonRuns, author: users.name })
    .from(lessonRuns)
    .innerJoin(courses, eq(courses.id, lessonRuns.courseId))
    .innerJoin(users, eq(users.id, lessonRuns.userId))
    .where(
      and(
        eq(lessonRuns.courseId, courseId),
        eq(lessonRuns.lessonId, lessonId),
        ne(lessonRuns.userId, userId),
        ne(lessonRuns.sharedJson, "[]"),
        or(
          eq(courses.userId, userId),
          sql`exists (select 1 from ${courseRoles} m
            where m.course_id = ${courses.id} and m.user_id = ${userId})`,
        ),
      ),
    )
    .orderBy(desc(lessonRuns.createdAt), sql`${lessonRuns}.rowid desc`)
    .limit(COLLEAGUES_MAX)
    .all();
  return rows.flatMap(({ row, author }) => {
    const look = LessonLookSchema.safeParse(JSON.parse(row.lookJson));
    if (!look.success) return [];
    const notes = parseShared(row.sharedJson, look.data.notes.length).map(
      (i) => look.data.notes[i] as string,
    );
    if (!notes.length) return [];
    return [
      {
        author: author ?? "",
        ...(look.data.label ? { label: look.data.label } : {}),
        at: row.createdAt,
        notes,
      },
    ];
  });
}

function recordOf(row: typeof lessonRuns.$inferSelect, look: LessonLook): LessonRunRecord {
  return {
    id: row.id,
    look,
    createdAt: row.createdAt,
    shared: parseShared(row.sharedJson, look.notes.length),
  };
}

/** The teacher's last run of this lesson, or null. */
export async function lastLessonRun(
  userId: string,
  courseId: string,
  lessonId: string,
): Promise<LessonRunRecord | null> {
  const row = getDb()
    .select()
    .from(lessonRuns)
    .where(
      and(
        eq(lessonRuns.userId, userId),
        eq(lessonRuns.courseId, courseId),
        eq(lessonRuns.lessonId, lessonId),
      ),
    )
    .orderBy(desc(lessonRuns.createdAt))
    .limit(1)
    .get();
  if (!row) return null;
  const look = LessonLookSchema.safeParse(JSON.parse(row.lookJson));
  return look.success ? recordOf(row, look.data) : null;
}

/** How many labels the teacher page offers again. */
const LABELS_MAX = 8;

/**
 * The labels the teacher gave this lesson for before ("batch 1"), newest first, each once, so
 * the next time is one tap. Only the caller's own runs.
 */
export async function lessonRunLabels(
  userId: string,
  courseId: string,
  lessonId: string,
): Promise<string[]> {
  const rows = getDb()
    .select({ lookJson: lessonRuns.lookJson })
    .from(lessonRuns)
    .where(
      and(
        eq(lessonRuns.userId, userId),
        eq(lessonRuns.courseId, courseId),
        eq(lessonRuns.lessonId, lessonId),
      ),
    )
    .orderBy(desc(lessonRuns.createdAt), sql`rowid desc`)
    .limit(200)
    .all();
  const labels: string[] = [];
  for (const row of rows) {
    const look = LessonLookSchema.safeParse(JSON.parse(row.lookJson));
    const label = look.success ? look.data.label : undefined;
    if (label && !labels.includes(label)) labels.push(label);
    if (labels.length === LABELS_MAX) break;
  }
  return labels;
}

/** The teacher's kept runs of this lesson, newest first (at most 100), for `historyOf`. */
export async function recentLessonRuns(
  userId: string,
  courseId: string,
  lessonId: string,
): Promise<LessonRunRecord[]> {
  const rows = getDb()
    .select()
    .from(lessonRuns)
    .where(
      and(
        eq(lessonRuns.userId, userId),
        eq(lessonRuns.courseId, courseId),
        eq(lessonRuns.lessonId, lessonId),
      ),
    )
    .orderBy(desc(lessonRuns.createdAt), sql`rowid desc`)
    .limit(100)
    .all();
  return rows.flatMap((row) => {
    const look = LessonLookSchema.safeParse(JSON.parse(row.lookJson));
    return look.success ? [recordOf(row, look.data)] : [];
  });
}
