import { beforeAll, describe, expect, it } from "vitest";
import type { LessonLook } from "~/lib/lessonMode/look";

process.env.DATABASE_URL = "file::memory:";

let repo: typeof import("~/server/repositories/lessonRuns.server");
let courses: typeof import("~/server/repositories/courses.server");
let members: typeof import("~/server/repositories/courseMembers.server");
let teams: typeof import("~/server/repositories/teams.server");
let users: typeof import("~/server/repositories/users.server");

/** Owner, an editor of the course, and a teacher outside it. */
const OWNER = "sn-owner";
const EDITOR = "sn-editor";
const STRANGER = "sn-stranger";
let courseId = "";

const look = (notes: string[], label?: string): LessonLook => ({
  phases: [{ methodId: "lecture", plan: 20, used: 22 }],
  minutes: 22,
  ...(label ? { label } : {}),
  notes,
  statements: [],
});

beforeAll(async () => {
  repo = await import("~/server/repositories/lessonRuns.server");
  courses = await import("~/server/repositories/courses.server");
  members = await import("~/server/repositories/courseMembers.server");
  teams = await import("~/server/repositories/teams.server");
  users = await import("~/server/repositories/users.server");
  for (const [id, name] of <[string, string][]>[
    [OWNER, "Olga Eigenaar"],
    [EDITOR, "Eva Bewerker"],
    [STRANGER, "Sam Buiten"],
  ])
    await users.createUser({
      id,
      email: `${id}@example.org`,
      name,
      passwordHash: "x",
      role: "teacher",
    });
  const team = await teams.createTeam("Lesnotities");
  await teams.addMember(team.id, OWNER);
  await teams.addMember(team.id, EDITOR);
  courseId = (
    await courses.createCourse(OWNER, {
      name: "Databases",
      data: { outcomes: [], activities: [], assessments: [] },
    })
  ).id;
  expect(await members.setCourseMember(OWNER, courseId, EDITOR, "editor")).toBe(true);
});

describe("shared lesson notes", () => {
  it("show a colleague only the notes the teacher chose to share, with who wrote them", async () => {
    await repo.saveLessonRun(
      EDITOR,
      courseId,
      "l1",
      look(["Ging te snel", "Lisa vroeg", "Werkte goed"], "batch 2"),
      [0, 2],
    );
    const shared = await repo.colleagueNotes(OWNER, courseId, "l1");
    expect(shared).toHaveLength(1);
    expect(shared[0]).toMatchObject({
      author: "Eva Bewerker",
      label: "batch 2",
      notes: ["Ging te snel", "Werkte goed"],
    });
    expect(shared[0]?.at).toBeInstanceOf(Date);
  });

  it("keep notes private by default and never list the reader's own", async () => {
    await repo.saveLessonRun(OWNER, courseId, "l1", look(["Eigen notitie"]));
    expect(await repo.colleagueNotes(OWNER, courseId, "l1")).toHaveLength(1);
    expect(await repo.colleagueNotes(EDITOR, courseId, "l1")).toEqual([]);
  });

  it("are not for a teacher outside the course, nor for another lesson", async () => {
    expect(await repo.colleagueNotes(STRANGER, courseId, "l1")).toEqual([]);
    expect(await repo.colleagueNotes(OWNER, courseId, "l2")).toEqual([]);
  });

  it("ignore a share that points at no note", async () => {
    const run = await repo.saveLessonRun(EDITOR, courseId, "l3", look(["Een"]), [0, 0, 5, -1]);
    expect(run.shared).toEqual([0]);
  });

  it("can be shared and taken back later, only by the teacher who wrote them", async () => {
    const run = await repo.saveLessonRun(EDITOR, courseId, "l4", look(["Een", "Twee"]));
    expect(await repo.colleagueNotes(OWNER, courseId, "l4")).toEqual([]);
    expect(await repo.setNoteShared(EDITOR, run.id, 1, true)).toBe(true);
    expect((await repo.colleagueNotes(OWNER, courseId, "l4"))[0]?.notes).toEqual(["Twee"]);
    expect(await repo.setNoteShared(OWNER, run.id, 1, false)).toBe(false);
    expect(await repo.setNoteShared(EDITOR, run.id, 7, true)).toBe(false);
    expect(await repo.setNoteShared(EDITOR, run.id, 1, false)).toBe(true);
    expect(await repo.colleagueNotes(OWNER, courseId, "l4")).toEqual([]);
  });

  it("tell the teacher's own runs which notes are shared", async () => {
    const [run] = await repo.recentLessonRuns(EDITOR, courseId, "l1");
    expect(run?.shared).toEqual([0, 2]);
  });

  it("go with the account of the teacher who wrote them", async () => {
    await users.deleteUserCascade(EDITOR);
    expect(await repo.colleagueNotes(OWNER, courseId, "l1")).toEqual([]);
  });
});
