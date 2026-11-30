import { beforeAll, describe, expect, it } from "vitest";
import type { LessonLook } from "~/lib/lessonMode/look";

process.env.DATABASE_URL = "file::memory:";

let repo: typeof import("~/server/repositories/lessonRuns.server");
let courses: typeof import("~/server/repositories/courses.server");
let users: typeof import("~/server/repositories/users.server");

const A = "lr-a";
const B = "lr-b";
const look = (note: string): LessonLook => ({
  phases: [{ methodId: "lecture", plan: 20, used: 22 }],
  minutes: 22,
  notes: [note],
  statements: [],
});
const data = { outcomes: [], activities: [], assessments: [] };

beforeAll(async () => {
  repo = await import("~/server/repositories/lessonRuns.server");
  courses = await import("~/server/repositories/courses.server");
  users = await import("~/server/repositories/users.server");
  for (const id of [A, B])
    await users.createUser({
      id,
      email: `${id}@example.org`,
      name: id,
      passwordHash: "x",
      role: "teacher",
    });
});

describe("lesson runs", () => {
  it("keep the last run of a lesson for the teacher who gave it", async () => {
    await repo.saveLessonRun(A, "c1", "l1", look("eerste"));
    await new Promise((r) => setTimeout(r, 5));
    await repo.saveLessonRun(A, "c1", "l1", look("tweede"));
    const last = await repo.lastLessonRun(A, "c1", "l1");
    expect(last?.look.notes).toEqual(["tweede"]);
    expect(last?.createdAt).toBeInstanceOf(Date);
  });

  it("are never another teacher's, also not on the same lesson", async () => {
    expect(await repo.lastLessonRun(B, "c1", "l1")).toBeNull();
    expect(await repo.lastLessonRun(A, "c1", "other")).toBeNull();
  });

  it("refuse a look that does not parse", async () => {
    await expect(
      repo.saveLessonRun(A, "c1", "l1", { ...look("x"), minutes: -5 }),
    ).rejects.toThrow();
  });

  it("go with the course", async () => {
    const c = await courses.createCourse(A, { name: "Weg", data });
    await repo.saveLessonRun(A, c.id, "l1", look("x"));
    expect(await courses.deleteCourse(A, c.id)).toBe(true);
    expect(await repo.lastLessonRun(A, c.id, "l1")).toBeNull();
  });

  it("go with the account", async () => {
    await repo.saveLessonRun(B, "c9", "l1", look("x"));
    await users.deleteUserCascade(B);
    expect(await repo.lastLessonRun(B, "c9", "l1")).toBeNull();
  });
});
