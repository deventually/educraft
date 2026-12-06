import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { signInAs, signedRequest } from "../helpers/session";
import { emptyCourseData } from "~/lib/courses/schema";

// Isolated in-memory SQLite before any server module loads.
process.env.DATABASE_URL = "file::memory:";

let repo: typeof import("~/server/repositories/courses.server");
let members: typeof import("~/server/repositories/courseMembers.server");
let list: typeof import("~/routes/courses._index");

beforeAll(async () => {
  repo = await import("~/server/repositories/courses.server");
  members = await import("~/server/repositories/courseMembers.server");
  list = await import("~/routes/courses._index");
  const users = await import("~/server/repositories/users.server");
  const teams = await import("~/server/repositories/teams.server");
  await users.createUser({ id: "des-b", name: "Bram", passwordHash: "x", role: "teacher" });
  await signInAs({ id: "des-a", name: "Anna" });
  const team = await teams.createTeam("Economie");
  await teams.addMember(team.id, "des-a");
  await teams.addMember(team.id, "des-b");
});

beforeEach(() => signInAs({ id: "des-a", name: "Anna" }));

function post(fields: Record<string, string>, locale = "nl"): Request {
  return signedRequest("http://localhost/courses", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: `lang=${locale}` },
    body: new URLSearchParams(fields).toString(),
  });
}

const act = (fields: Record<string, string>, locale?: string) =>
  list.action({ request: post(fields, locale) } as never);
const load = async () =>
  (await list.loader({ request: signedRequest("http://localhost/courses") } as never)) as Awaited<
    ReturnType<typeof list.loader>
  >;

const workshop = () => ({ ...emptyCourseData(), size: "workshop" as const, studyYear: "2026" });

// Seam: the /courses loader and action, signed in for real (design routes, part 4).
describe("/courses: the list of designs", () => {
  it("names the size of each design, and whether the viewer may manage it", async () => {
    const own = await repo.createCourse("des-a", { name: "Klantgesprek", data: workshop() });
    const theirs = await repo.createCourse("des-b", { name: "Bij Bram" });
    await members.setCourseMember("des-b", theirs.id, "des-a", "editor");
    const { courses } = await load();
    expect(courses.find((c) => c.id === own.id)).toMatchObject({ size: "workshop", manage: true });
    expect(courses.find((c) => c.id === theirs.id)).toMatchObject({
      size: "course",
      manage: false,
    });
  });

  it("duplicates a design: a copy of the viewer's own, the original unchanged", async () => {
    const original = await repo.createCourse("des-a", { name: "Pitchen", data: workshop() });
    expect(await act({ intent: "duplicate", id: original.id })).toEqual({
      ok: true,
      intent: "duplicate",
      message: "Kopie gemaakt: Pitchen (kopie).",
    });
    const copy = (await repo.listCourses("des-a")).find((c) => c.name === "Pitchen (kopie)");
    expect(copy).toMatchObject({ ownerId: "des-a", data: { size: "workshop", studyYear: "2026" } });
    expect(copy?.data.outcomes).toEqual(original.data.outcomes);
    expect((await repo.getCourse("des-a", original.id))?.name).toBe("Pitchen");
    // In English the copy says so in English.
    await act({ intent: "duplicate", id: original.id }, "en");
    expect((await repo.listCourses("des-a")).map((c) => c.name)).toContain("Pitchen (copy)");
  });

  it("keeps a long name within the limit when it duplicates", async () => {
    const original = await repo.createCourse("des-a", { name: "x".repeat(200) });
    expect(await act({ intent: "duplicate", id: original.id })).toMatchObject({ ok: true });
  });

  it("archives a design out of the list and puts it back", async () => {
    const old = await repo.createCourse("des-a", { name: "Vorig jaar" });
    expect(await act({ intent: "archive", id: old.id })).toMatchObject({
      ok: true,
      intent: "archive",
    });
    let data = await load();
    expect(data.courses.map((c) => c.name)).not.toContain("Vorig jaar");
    expect(data.archived).toEqual([
      expect.objectContaining({ id: old.id, name: "Vorig jaar", size: "course", owner: true }),
    ]);

    expect(await act({ intent: "restore", id: old.id })).toMatchObject({
      ok: true,
      intent: "restore",
    });
    data = await load();
    expect(data.courses.map((c) => c.name)).toContain("Vorig jaar");
    expect(data.archived).toEqual([]);
  });

  it("refuses an editor or a stranger to duplicate or archive, and changes nothing", async () => {
    const theirs = await repo.createCourse("des-b", { name: "Van Bram" });
    await members.setCourseMember("des-b", theirs.id, "des-a", "editor");
    const stranger = await repo.createCourse("des-b", { name: "Niet gedeeld" });
    const before = (await repo.listCourses("des-a", { archived: "all" })).length;
    for (const intent of ["duplicate", "archive", "restore"])
      for (const id of [theirs.id, stranger.id])
        expect(await act({ intent, id })).toEqual({
          ok: false,
          intent,
          error:
            "Alleen de eigenaar of een mede-eigenaar kan dit ontwerp dupliceren of archiveren.",
        });
    expect((await repo.listCourses("des-a", { archived: "all" })).length).toBe(before);
    expect((await repo.getCourse("des-b", theirs.id))?.archivedAt).toBeNull();
  });

  it("deletes an archived design of the viewer's own", async () => {
    const old = await repo.createCourse("des-a", { name: "Weg ermee" });
    await act({ intent: "archive", id: old.id });
    expect(await act({ intent: "delete", id: old.id })).toMatchObject({ ok: true });
    expect(await repo.getCourse("des-a", old.id)).toBeNull();
  });
});

// Seam: the design's own page, signed in for real (design routes, part 4, follow-up).
describe("/courses/:id of an archived design", () => {
  const page = async (id: string) =>
    (await (
      await import("~/routes/courses.$id")
    ).loader({
      request: signedRequest(`http://localhost/courses/${id}`),
      params: { id },
    } as never)) as { archived: { canRestore: boolean } | null };
  const restore = async (id: string) =>
    (await import("~/routes/courses.$id")).action({
      request: signedRequest(`http://localhost/courses/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: "lang=nl" },
        body: new URLSearchParams({ intent: "restore" }).toString(),
      }),
      params: { id },
    } as never);

  it("says it is archived, and the owner puts it back from there", async () => {
    const old = await repo.createCourse("des-a", { name: "Uit het archief" });
    expect((await page(old.id)).archived).toBeNull();
    await act({ intent: "archive", id: old.id });
    expect((await page(old.id)).archived).toEqual({ canRestore: true });

    expect(await restore(old.id)).toEqual({
      ok: true,
      intent: "restore",
      message: "Teruggezet in je ontwerpen.",
    });
    expect((await repo.getCourse("des-a", old.id))?.archivedAt).toBeNull();
  });

  it("tells an editor too, who cannot put it back", async () => {
    const theirs = await repo.createCourse("des-b", { name: "Archief van Bram" });
    await members.setCourseMember("des-b", theirs.id, "des-a", "editor");
    const { setCourseArchived } = await import("~/server/repositories/courseArchive.server");
    await setCourseArchived("des-b", theirs.id, true);
    expect((await page(theirs.id)).archived).toEqual({ canRestore: false });
    expect(await restore(theirs.id)).toMatchObject({ ok: false, intent: "restore" });
    expect((await repo.getCourse("des-b", theirs.id))?.archivedAt).not.toBeNull();
  });
});
