/**
 * Courses and their generation links (brief P20, 20.2). Repository rule: async,
 * every query scoped to the caller in the WHERE clause, and every write re-parsed with
 * `CourseDataSchema` so the stored graph is always consistent.
 *
 * Who may do what (BESLUIT-2026-11-10-5): the owner (`courses.user_id`) and the course's
 * editors (`course_members`) read and change its content (`mayEdit`); only the owner
 * deletes it or points it at a context profile (`ownCourse`). Links and reviews stay with
 * the person who made them. Archiving is in `courseArchive.server.ts`.
 */
import { randomUUID } from "node:crypto";
import { and, desc, eq, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import { CourseDataSchema, COURSE_LIMITS, emptyCourseData } from "~/lib/courses/schema";
import type { CourseData } from "~/lib/courses/types";
import { type CourseRun, forNewRun } from "~/lib/courses/newRun";
import { getDb } from "../db.server";
import {
  agentReviews,
  contextProfiles,
  courseLinks,
  courseMembers,
  courseTeams,
  courses,
  generations,
  lessonRuns,
  programmeCourses,
  reviewDecisions,
  shares,
  users,
} from "../schema.server";
import { courseRoles } from "./courseRoles.server";

export interface Course {
  id: string;
  /** The owner; anyone else who sees the course is one of its members. */
  ownerId: string;
  ownerName: string;
  /** The caller's own role on the course (BESLUIT-2026-11-10-5). */
  role: "owner" | "editor" | "co-owner";
  name: string;
  contextProfileId: string | null;
  data: CourseData;
  createdAt: Date;
  updatedAt: Date;
  /** When it was archived (design routes, part 4); null while it is in use. */
  archivedAt: Date | null;
}

export type CourseLink = typeof courseLinks.$inferSelect;

const cap = (limit?: number) => Math.min(limit ?? 50, 500);

function parseName(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length < 1 || trimmed.length > COURSE_LIMITS.title)
    throw new Error("Invalid course name");
  return trimmed;
}

const parseData = (data: CourseData): CourseData => CourseDataSchema.parse(data) as CourseData;

/** A course may only point at the caller's own context profile. */
function assertOwnProfile(userId: string, profileId: string | null): void {
  if (profileId === null) return;
  const own = getDb()
    .select({ id: contextProfiles.id })
    .from(contextProfiles)
    .where(and(eq(contextProfiles.id, profileId), eq(contextProfiles.userId, userId)))
    .get();
  if (!own) throw new Error("Unknown context profile");
}

function rowToCourse({
  row,
  ownerName,
  memberRole,
}: {
  row: typeof courses.$inferSelect;
  ownerName: string | null;
  memberRole?: string | null;
}): Course {
  return {
    id: row.id,
    ownerId: row.userId,
    ownerName: ownerName ?? "",
    role: memberRole === "co-owner" ? "co-owner" : memberRole ? "editor" : "owner",
    name: row.name,
    contextProfileId: row.contextProfileId,
    data: parseData(JSON.parse(row.dataJson)),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    archivedAt: row.archivedAt ?? null,
  };
}

const ownCourse = (userId: string, id: string) =>
  and(eq(courses.id, id), eq(courses.userId, userId));

/** The caller owns the course or is one of its editors. */
const mayEdit = (userId: string) =>
  or(
    eq(courses.userId, userId),
    sql`exists (select 1 from ${courseRoles} m
      where m.course_id = ${courses.id} and m.user_id = ${userId})`,
  );

/** The course with its owner's name and the caller's member role (null for the owner). */
const withOwner = (userId: string) =>
  getDb()
    .select({
      row: courses,
      ownerName: users.name,
      // "co-owner" sorts before "editor": `min` is the strongest role (member or team).
      memberRole: sql<string | null>`(select min(m.role) from ${courseRoles} m
        where m.course_id = ${courses.id} and m.user_id = ${userId})`,
    })
    .from(courses)
    .leftJoin(users, eq(users.id, courses.userId));

const ARCHIVED = {
  exclude: isNull(courses.archivedAt),
  only: isNotNull(courses.archivedAt),
  all: undefined,
} as const;

/** The caller's own courses and the ones they edit, newest first; by default not archived. */
export async function listCourses(
  userId: string,
  opts: { limit?: number; archived?: keyof typeof ARCHIVED } = {},
): Promise<Course[]> {
  return withOwner(userId)
    .where(and(mayEdit(userId), ARCHIVED[opts.archived ?? "exclude"]))
    .orderBy(desc(courses.updatedAt))
    .limit(cap(opts.limit))
    .all()
    .map(rowToCourse);
}

export async function getCourse(userId: string, id: string): Promise<Course | null> {
  const hit = withOwner(userId)
    .where(and(eq(courses.id, id), mayEdit(userId)))
    .get();
  return hit ? rowToCourse(hit) : null;
}

export async function createCourse(
  userId: string,
  input: { name: string; contextProfileId?: string | null; data?: CourseData },
): Promise<Course> {
  const data = parseData(input.data ?? emptyCourseData());
  const contextProfileId = input.contextProfileId ?? null;
  assertOwnProfile(userId, contextProfileId);
  const now = new Date();
  const row = {
    id: randomUUID(),
    userId,
    name: parseName(input.name),
    contextProfileId,
    dataJson: JSON.stringify(data),
    createdAt: now,
    updatedAt: now,
  };
  getDb().insert(courses).values(row).run();
  const owner = getDb().select({ name: users.name }).from(users).where(eq(users.id, userId)).get();
  return {
    id: row.id,
    ownerId: userId,
    ownerName: owner?.name ?? "",
    role: "owner",
    name: row.name,
    contextProfileId,
    data,
    createdAt: now,
    updatedAt: now,
    archivedAt: null,
  };
}

/**
 * Updates name, context profile and/or data. Returns null when the caller neither owns nor
 * edits the course; throws on invalid input (nothing is written), and when an editor tries
 * to change the context profile, which is the owner's. A link whose item left the course,
 * anyone's, keeps the course but loses the item.
 */
export async function updateCourse(
  userId: string,
  id: string,
  patch: { name?: string; contextProfileId?: string | null; data?: CourseData },
): Promise<Course | null> {
  const existing = await getCourse(userId, id);
  if (!existing) return null;
  const name = patch.name === undefined ? existing.name : parseName(patch.name);
  const data = patch.data === undefined ? existing.data : parseData(patch.data);
  const contextProfileId =
    patch.contextProfileId === undefined ? existing.contextProfileId : patch.contextProfileId;
  if (contextProfileId !== existing.contextProfileId) {
    if (existing.ownerId !== userId) throw new Error("Only the owner sets the context profile");
    assertOwnProfile(userId, contextProfileId);
  }
  // Strictly later than the previous write, so "newest first" stays stable.
  const updatedAt = new Date(Math.max(Date.now(), existing.updatedAt.getTime() + 1));
  const itemIds = new Set([...data.activities, ...data.assessments].map((i) => i.id));
  getDb().transaction((tx) => {
    tx.update(courses)
      .set({ name, contextProfileId, dataJson: JSON.stringify(data), updatedAt })
      .where(eq(courses.id, id))
      .run();
    const stale = tx
      .select({ id: courseLinks.id, itemId: courseLinks.itemId })
      .from(courseLinks)
      .where(eq(courseLinks.courseId, id))
      .all()
      .filter((l) => l.itemId !== null && !itemIds.has(l.itemId))
      .map((l) => l.id);
    if (stale.length)
      tx.update(courseLinks).set({ itemId: null }).where(inArray(courseLinks.id, stale)).run();
  });
  return { ...existing, name, contextProfileId, data, updatedAt };
}

/**
 * A new run of a course, by its owner or a co-owner: a new course of the caller's own with the
 * same content and the run the teacher chose (`forNewRun`). The context profile comes along
 * only for the owner, whose it is. Sharing, members, linked work and reviews stay with the
 * original. Null when the caller is neither owner nor co-owner; throws on invalid input
 * (nothing is written).
 */
export async function copyCourse(
  userId: string,
  id: string,
  input: { name: string } & CourseRun,
): Promise<Course | null> {
  const course = await getCourse(userId, id);
  if (!course || course.role === "editor") return null;
  return createCourse(userId, {
    name: input.name,
    contextProfileId: course.role === "owner" ? course.contextProfileId : null,
    data: forNewRun(course.data, input),
  });
}

/**
 * Deletes the course, everyone's links and reviews of it, its shares (P28.4) and its
 * editors in one transaction. Only the owner can.
 */
export async function deleteCourse(userId: string, id: string): Promise<boolean> {
  return getDb().transaction((tx) => {
    const result = tx.delete(courses).where(ownCourse(userId, id)).run();
    if (result.changes === 0) return false;
    tx.delete(courseLinks).where(eq(courseLinks.courseId, id)).run();
    tx.delete(courseMembers).where(eq(courseMembers.courseId, id)).run();
    tx.delete(courseTeams).where(eq(courseTeams.courseId, id)).run();
    // Lesson mode: the lessons as they were given, by anyone who taught them.
    tx.delete(lessonRuns).where(eq(lessonRuns.courseId, id)).run();
    tx.delete(shares)
      .where(and(eq(shares.kind, "course"), eq(shares.itemId, id)))
      .run();
    tx.delete(programmeCourses)
      .where(and(eq(programmeCourses.courseId, id), eq(programmeCourses.userId, userId)))
      .run();
    // P21.3: the course's role-agent reviews and the decisions on them.
    const reviewIds = tx
      .select({ id: agentReviews.id })
      .from(agentReviews)
      .where(eq(agentReviews.courseId, id))
      .all()
      .map((r) => r.id);
    if (reviewIds.length) {
      tx.delete(reviewDecisions).where(inArray(reviewDecisions.reviewId, reviewIds)).run();
      tx.delete(agentReviews).where(inArray(agentReviews.id, reviewIds)).run();
    }
    return true;
  });
}

/**
 * Links a generation to a course, optionally to one activity or assessment. The caller
 * must own both the course and the generation, and `itemId` must exist in the course;
 * otherwise nothing is written and the result is null. Re-linking upserts.
 */
export async function linkGeneration(
  userId: string,
  courseId: string,
  generationId: string,
  itemId?: string | null,
): Promise<CourseLink | null> {
  const course = await getCourse(userId, courseId);
  if (!course) return null;
  const generation = getDb()
    .select({ id: generations.id })
    .from(generations)
    .where(and(eq(generations.id, generationId), eq(generations.userId, userId)))
    .get();
  if (!generation) return null;
  const item = itemId ?? null;
  if (item !== null) {
    const known = [...course.data.activities, ...course.data.assessments].some(
      (i) => i.id === item,
    );
    if (!known) return null;
  }
  const row: CourseLink = {
    id: randomUUID(),
    userId,
    courseId,
    generationId,
    itemId: item,
    createdAt: new Date(),
  };
  return getDb()
    .insert(courseLinks)
    .values(row)
    .onConflictDoUpdate({
      target: [courseLinks.courseId, courseLinks.generationId],
      set: { itemId: item },
    })
    .returning()
    .get();
}

export async function unlinkGeneration(
  userId: string,
  courseId: string,
  generationId: string,
): Promise<boolean> {
  const result = getDb()
    .delete(courseLinks)
    .where(
      and(
        eq(courseLinks.courseId, courseId),
        eq(courseLinks.generationId, generationId),
        eq(courseLinks.userId, userId),
      ),
    )
    .run();
  return result.changes > 0;
}

export async function listLinksForCourse(
  userId: string,
  courseId: string,
  limit?: number,
): Promise<CourseLink[]> {
  return getDb()
    .select()
    .from(courseLinks)
    .where(and(eq(courseLinks.courseId, courseId), eq(courseLinks.userId, userId)))
    .orderBy(desc(courseLinks.createdAt))
    .limit(cap(limit))
    .all();
}

/** All of the caller's links, for the course badges on "Mijn werk". */
export async function listCourseLinksForUser(
  userId: string,
  limit?: number,
): Promise<CourseLink[]> {
  return getDb()
    .select()
    .from(courseLinks)
    .where(eq(courseLinks.userId, userId))
    .orderBy(desc(courseLinks.createdAt))
    .limit(cap(limit))
    .all();
}

export interface LinkedWork {
  generationId: string;
  toolSlug: string;
  stageId: string | null;
  itemId: string | null;
  createdAt: Date;
}

/** The caller's work linked to one course, newest link first (the course page, 20.4). */
export async function listLinkedWork(
  userId: string,
  courseId: string,
  limit?: number,
): Promise<LinkedWork[]> {
  return getDb()
    .select({
      generationId: generations.id,
      toolSlug: generations.toolSlug,
      stageId: generations.stageId,
      itemId: courseLinks.itemId,
      createdAt: generations.createdAt,
    })
    .from(courseLinks)
    .innerJoin(
      generations,
      and(eq(generations.id, courseLinks.generationId), eq(generations.userId, userId)),
    )
    .where(and(eq(courseLinks.courseId, courseId), eq(courseLinks.userId, userId)))
    .orderBy(desc(courseLinks.createdAt))
    .limit(cap(limit))
    .all();
}
