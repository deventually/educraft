import { beforeAll, describe, expect, it } from "vitest";
import { emptyCourseData } from "~/lib/courses/schema";

// Isolated in-memory SQLite before any server module loads.
process.env.DATABASE_URL = "file::memory:";

let courses: typeof import("~/server/repositories/courses.server");
let members: typeof import("~/server/repositories/courseMembers.server");
let archive: typeof import("~/server/repositories/courseArchive.server");

beforeAll(async () => {
  courses = await import("~/server/repositories/courses.server");
  members = await import("~/server/repositories/courseMembers.server");
  archive = await import("~/server/repositories/courseArchive.server");
  const users = await import("~/server/repositories/users.server");
  for (const [id, name] of [
    ["arc-a", "Anna"],
    ["arc-b", "Bram"],
    ["arc-c", "Cor"],
  ] as const)
    await users.createUser({ id, name, passwordHash: "x", role: "teacher" });
  // Members are team-mates: Anna and Bram share a team, Cor is a stranger.
  const teams = await import("~/server/repositories/teams.server");
  const team = await teams.createTeam("Wiskunde");
  await teams.addMember(team.id, "arc-a");
  await teams.addMember(team.id, "arc-b");
});

const names = async (userId: string, archived?: "only" | "all") =>
  (await courses.listCourses(userId, archived ? { archived } : {})).map((c) => c.name).sort();

// Seam: the repository's exported functions on the in-memory database, with three users.
describe("archiving a design (design routes, part 4)", () => {
  it("takes it out of the list without deleting it, and puts it back", async () => {
    const kept = await courses.createCourse("arc-a", { name: "Statistiek" });
    const old = await courses.createCourse("arc-a", {
      name: "Oude workshop",
      data: { ...emptyCourseData(), size: "workshop" },
    });

    expect(await archive.setCourseArchived("arc-a", old.id, true)).toBe(true);
    expect(await names("arc-a")).toEqual(["Statistiek"]);
    expect(await names("arc-a", "only")).toEqual(["Oude workshop"]);
    expect(await names("arc-a", "all")).toEqual(["Oude workshop", "Statistiek"]);
    // Still there: it opens, with its content.
    expect(await courses.getCourse("arc-a", old.id)).toMatchObject({
      name: "Oude workshop",
      archivedAt: expect.any(Date),
      data: { size: "workshop" },
    });

    expect(await archive.setCourseArchived("arc-a", old.id, false)).toBe(true);
    expect(await names("arc-a")).toEqual(["Oude workshop", "Statistiek"]);
    expect((await courses.getCourse("arc-a", kept.id))?.archivedAt).toBeNull();
  });

  it("is for the owner and a co-owner; an editor or a stranger changes nothing", async () => {
    const course = await courses.createCourse("arc-a", { name: "Kansrekening" });
    await members.setCourseMember("arc-a", course.id, "arc-b", "editor");
    expect(await archive.setCourseArchived("arc-b", course.id, true)).toBe(false);
    expect(await archive.setCourseArchived("arc-c", course.id, true)).toBe(false);
    expect((await courses.getCourse("arc-a", course.id))?.archivedAt).toBeNull();

    await members.setCourseMember("arc-a", course.id, "arc-b", "co-owner");
    expect(await archive.setCourseArchived("arc-b", course.id, true)).toBe(true);
    // Archived for everyone who works on it.
    expect(await names("arc-a")).not.toContain("Kansrekening");
    expect(await names("arc-b")).not.toContain("Kansrekening");
  });

  it("does not carry over to a copy", async () => {
    const course = await courses.createCourse("arc-c", { name: "Algebra" });
    await archive.setCourseArchived("arc-c", course.id, true);
    const copy = await courses.copyCourse("arc-c", course.id, { name: "Algebra (kopie)" });
    expect(copy?.archivedAt).toBeNull();
    expect(await names("arc-c")).toEqual(["Algebra (kopie)"]);
  });
});

// Seam: the loaders' server helpers. An archived design is gone from the pickers, not from history.
describe("an archived design elsewhere in the app", () => {
  it("keeps the badge on linked work in Mijn werk, but is no longer offered to link to", async () => {
    const { saveGeneration } = await import("~/server/repositories/generations.server");
    const { loadCourseLinks } = await import("~/server/courses.server");
    const course = await courses.createCourse("arc-c", { name: "Meetkunde" });
    const g = await saveGeneration({
      userId: "arc-c",
      toolSlug: "lesson-plan",
      model: "m",
      input: {},
      outputLanguage: "nl",
      outputMarkdown: "x",
    });
    await courses.linkGeneration("arc-c", course.id, g.id);
    await archive.setCourseArchived("arc-c", course.id, true);

    const { targets, byGeneration } = await loadCourseLinks("arc-c");
    expect(targets.map((t) => t.courseName)).not.toContain("Meetkunde");
    expect(byGeneration[g.id]).toEqual([
      { courseId: course.id, courseName: "Meetkunde", itemTitle: null },
    ]);
  });

  it("still counts as evidence for a dossier", async () => {
    const { anchorCourses } = await import("~/server/dossierAnchors.server");
    const course = await courses.createCourse("arc-b", { name: "Vorig jaar" });
    await archive.setCourseArchived("arc-b", course.id, true);
    expect((await anchorCourses("arc-b")).map((c) => c.name)).toContain("Vorig jaar");
  });
});
