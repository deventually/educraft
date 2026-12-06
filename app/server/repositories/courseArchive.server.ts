/**
 * Archiving a course (design routes, part 4): it leaves every list (`listCourses` leaves it out
 * unless asked) and still opens, for everyone who works on it. Repository rule: the caller must
 * own or co-own the course, checked through `getCourse` before anything is written.
 */
import { eq } from "drizzle-orm";
import { getDb } from "../db.server";
import { courses } from "../schema.server";
import { getCourse } from "./courses.server";

/**
 * Archives the course (`true`) or puts it back (`false`). Only the owner and a co-owner can;
 * false for anyone else. Nothing else about the course changes.
 */
export async function setCourseArchived(
  userId: string,
  id: string,
  archived: boolean,
): Promise<boolean> {
  const course = await getCourse(userId, id);
  if (!course || course.role === "editor") return false;
  getDb()
    .update(courses)
    .set({ archivedAt: archived ? new Date() : null })
    .where(eq(courses.id, id))
    .run();
  return true;
}
