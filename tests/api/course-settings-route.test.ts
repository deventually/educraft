import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { signInAs, signedRequest } from "../helpers/session";
import { alignedCourse } from "../courses/fixtures";

// Isolated in-memory SQLite before any server module loads.
process.env.DATABASE_URL = "file::memory:";

let courses: typeof import("~/server/repositories/courses.server");
let programmes: typeof import("~/server/repositories/programmes.server");
let teams: typeof import("~/server/repositories/teams.server");
let detail: typeof import("~/routes/courses.$id");

beforeAll(async () => {
  courses = await import("~/server/repositories/courses.server");
  programmes = await import("~/server/repositories/programmes.server");
  teams = await import("~/server/repositories/teams.server");
  detail = await import("~/routes/courses.$id");
});

let n = 0;
let me = { id: "", role: "teacher" as const };

beforeEach(async () => {
  n += 1;
  me = { id: `settings-teacher-${n}`, role: "teacher" };
  await signInAs({ id: me.id, name: "Docent" });
});

const act = (id: string, fields: Record<string, string>) =>
  detail.action({
    request: signedRequest(`http://localhost/courses/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: "lang=nl" },
      body: new URLSearchParams(fields).toString(),
    }),
    params: { id },
  } as never);

// Seam: the course page's action with a signed-in teacher, and the stored course.
describe("the settings of a design per form", () => {
  it("saves a single test's study year and examiners with its details, and keeps its other module details", async () => {
    const c = await courses.createCourse(me.id, {
      name: "Eindtoets",
      data: { ...alignedCourse(), activities: [], size: "test", code: "DB1", leader: "Docent A" },
    });
    expect(
      await act(c.id, {
        intent: "settings",
        name: "Eindtoets",
        size: "test",
        studyYear: "2026-2027",
        examiners: "Docenten Informatica",
      }),
    ).toMatchObject({ ok: true });
    expect((await courses.getCourse(me.id, c.id))?.data).toMatchObject({
      studyYear: "2026-2027",
      examiners: "Docenten Informatica",
      code: "DB1",
      leader: "Docent A",
    });
  });

  it("refuses to make a course with tests a single lesson, and says what to do first", async () => {
    const c = await courses.createCourse(me.id, { name: "SE", data: alignedCourse() });
    expect(await act(c.id, { intent: "settings", name: "SE", size: "lesson" })).toEqual({
      ok: false,
      error: "Wisselen kan nu niet. Haal eerst de toetsen weg. Houd eerst één les of toets over.",
    });
    expect((await courses.getCourse(me.id, c.id))?.data.size).toBeUndefined();
    // Saving the details with the form it already has still works.
    expect(await act(c.id, { intent: "settings", name: "SE 2", size: "course" })).toMatchObject({
      ok: true,
    });
  });

  it("keeps a course in a programme a course until it is taken out", async () => {
    const team = await teams.createTeam(`Informatica ${n}`);
    await teams.addMember(team.id, me.id);
    const p = await programmes.createProgramme({ id: "x", role: "admin" }, team.id, {
      name: "HBO-ICT",
      sector: "hbo",
      track: "bachelor",
    });
    const c = await courses.createCourse(me.id, { name: "Prog 1" });
    expect(await programmes.placeCourse(me, p!.id, c.id, { year: 1 })).toBe(true);
    expect(await act(c.id, { intent: "settings", name: "Prog 1", size: "workshop" })).toEqual({
      ok: false,
      error: "Wisselen kan nu niet. Haal het eerst uit de opleiding en de leerlijn.",
    });
    expect((await courses.getCourse(me.id, c.id))?.data.size).toBeUndefined();
  });
});
