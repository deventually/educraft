/**
 * A design into a course and out again (Ontwerpen per vorm, deel 6): the writes, each in one
 * transaction. The pure work (which cards, which outcomes) is `~/lib/courses/place`.
 *
 * Who may: moving and detaching take a design away from where it was, so they are for its owner
 * (deel 7): a move for the owner of the design, into a course they own or co-own; a detach for
 * the owner of the course. Everyone else who may change the course copies (`updateCourse`).
 * Checked through `getCourse` before anything is written.
 *
 * What follows the cards: on a move every link, lesson run and review of the design goes to the
 * course (the cards keep their ids), and the design is gone. The reviews keep their decisions,
 * so a rejected finding never comes back, but are dated before the course's own reviews, so the
 * course still shows its own as the latest. On a detach the caller's own links and lesson runs
 * of those cards follow to the new design; a colleague's stay with the course, at no card.
 */
import { randomUUID } from "node:crypto";
import { and, eq, inArray, min } from "drizzle-orm";
import { CourseDataSchema } from "~/lib/courses/schema";
import type { CourseData } from "~/lib/courses/types";
import { getDb } from "../db.server";
import {
  agentReviews,
  courseLinks,
  courseMembers,
  courseTeams,
  courses,
  lessonRuns,
  programmeCourses,
  shares,
} from "../schema.server";
import { getCourse } from "./courses.server";

const manages = (c: { role: string } | null): c is { role: "owner" | "co-owner" } =>
  c !== null && c.role !== "editor";

const parse = (d: CourseData) => JSON.stringify(CourseDataSchema.parse(d));

/**
 * Writes `data` (the course with the design's cards) to `targetId` and removes `sourceId`,
 * moving its links, lesson runs and reviews along. False unless the caller owns the design and
 * owns or co-owns the course; throws on invalid data (nothing is written).
 */
export async function moveDesignInto(
  userId: string,
  sourceId: string,
  targetId: string,
  data: CourseData,
): Promise<boolean> {
  if (sourceId === targetId) return false;
  const [source, target] = [await getCourse(userId, sourceId), await getCourse(userId, targetId)];
  if (source?.role !== "owner" || !manages(target) || !target) return false;
  const json = parse(data);
  const updatedAt = new Date(Math.max(Date.now(), target.updatedAt.getTime() + 1));
  getDb().transaction((tx) => {
    tx.update(courses).set({ dataJson: json, updatedAt }).where(eq(courses.id, targetId)).run();

    // Linked work: one link per (course, generation); a twin in the course wins.
    const there = new Set(
      tx
        .select({ g: courseLinks.generationId })
        .from(courseLinks)
        .where(eq(courseLinks.courseId, targetId))
        .all()
        .map((l) => l.g),
    );
    for (const link of tx
      .select()
      .from(courseLinks)
      .where(eq(courseLinks.courseId, sourceId))
      .all())
      if (there.has(link.generationId))
        tx.delete(courseLinks).where(eq(courseLinks.id, link.id)).run();
      else
        tx.update(courseLinks).set({ courseId: targetId }).where(eq(courseLinks.id, link.id)).run();

    tx.update(lessonRuns)
      .set({ courseId: targetId })
      .where(eq(lessonRuns.courseId, sourceId))
      .run();

    // Reviews: dated before the course's own, so those stay the latest the course shows.
    const oldest = tx
      .select({ at: min(agentReviews.createdAt) })
      .from(agentReviews)
      .where(eq(agentReviews.courseId, targetId))
      .get()?.at;
    const moved = tx.select().from(agentReviews).where(eq(agentReviews.courseId, sourceId)).all();
    for (const [i, r] of moved.entries()) {
      const createdAt =
        oldest && r.createdAt.getTime() >= oldest.getTime()
          ? new Date(oldest.getTime() - moved.length + i)
          : r.createdAt;
      tx.update(agentReviews)
        .set({ courseId: targetId, createdAt })
        .where(eq(agentReviews.id, r.id))
        .run();
    }

    // The design itself, with who it was shared with and who worked on it.
    tx.delete(courses).where(eq(courses.id, sourceId)).run();
    tx.delete(courseMembers).where(eq(courseMembers.courseId, sourceId)).run();
    tx.delete(courseTeams).where(eq(courseTeams.courseId, sourceId)).run();
    tx.delete(shares)
      .where(and(eq(shares.kind, "course"), eq(shares.itemId, sourceId)))
      .run();
    tx.delete(programmeCourses).where(eq(programmeCourses.courseId, sourceId)).run();
  });
  return true;
}

/**
 * Writes `course` (without the cards) to `courseId` and makes `loose` (those cards) a new design
 * of the caller's own, named `name`. The caller's links and lesson runs of `cardIds` follow; a
 * colleague's links lose their card. The context profile comes along. Null when the caller does
 * not own the course; throws on invalid data.
 */
export async function detachInto(
  userId: string,
  courseId: string,
  input: { name: string; loose: CourseData; course: CourseData; cardIds: string[] },
): Promise<{ id: string } | null> {
  const course = await getCourse(userId, courseId);
  if (course?.role !== "owner") return null;
  const [looseJson, courseJson] = [parse(input.loose), parse(input.course)];
  const id = randomUUID();
  const now = new Date();
  const updatedAt = new Date(Math.max(now.getTime(), course.updatedAt.getTime() + 1));
  const cards = input.cardIds.length > 0 ? input.cardIds : [""];
  getDb().transaction((tx) => {
    tx.insert(courses)
      .values({
        id,
        userId,
        name: input.name,
        contextProfileId: course.contextProfileId,
        dataJson: looseJson,
        createdAt: now,
        updatedAt: now,
      })
      .run();
    tx.update(courses)
      .set({ dataJson: courseJson, updatedAt })
      .where(eq(courses.id, courseId))
      .run();
    const ofCards = and(eq(courseLinks.courseId, courseId), inArray(courseLinks.itemId, cards));
    tx.update(courseLinks)
      .set({ courseId: id })
      .where(and(ofCards, eq(courseLinks.userId, userId)))
      .run();
    tx.update(courseLinks).set({ itemId: null }).where(ofCards).run();
    tx.update(lessonRuns)
      .set({ courseId: id })
      .where(
        and(
          eq(lessonRuns.courseId, courseId),
          eq(lessonRuns.userId, userId),
          inArray(lessonRuns.lessonId, cards),
        ),
      )
      .run();
  });
  return { id };
}
