/**
 * Lessons as they were given in lesson mode (step L3). Repository rule: async, every query
 * scoped to the teacher who gave the lesson (`userId`) in the WHERE clause, every write re-parsed
 * with `LessonLookSchema`. Never shared; `deleteCourse` and `deleteUserCascade` remove them.
 * The caller checks first that the teacher may open the course.
 */
import { randomUUID } from "node:crypto";
import { and, desc, eq, sql } from "drizzle-orm";
import { getDb } from "../db.server";
import { lessonRuns } from "../schema.server";
import { type LessonLook, LessonLookSchema } from "~/lib/lessonMode/look";

export interface LessonRunRecord {
  id: string;
  look: LessonLook;
  createdAt: Date;
}

export async function saveLessonRun(
  userId: string,
  courseId: string,
  lessonId: string,
  look: LessonLook,
): Promise<LessonRunRecord> {
  const row = {
    id: randomUUID(),
    userId,
    courseId,
    lessonId,
    lookJson: JSON.stringify(LessonLookSchema.parse(look)),
    createdAt: new Date(),
  };
  getDb().insert(lessonRuns).values(row).run();
  return { id: row.id, look, createdAt: row.createdAt };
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
  return look.success ? { id: row.id, look: look.data, createdAt: row.createdAt } : null;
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
    return look.success ? [{ id: row.id, look: look.data, createdAt: row.createdAt }] : [];
  });
}
