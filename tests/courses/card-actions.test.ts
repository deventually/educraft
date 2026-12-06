import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { signInAs, signedRequest } from "../helpers/session";
import { ACT1, ACT2, alignedCourse, LO1, LO2, TEST1 } from "./fixtures";
import type { CourseData } from "~/lib/courses/types";

// Isolated in-memory SQLite before any server module loads.
process.env.DATABASE_URL = "file::memory:";

let courses: typeof import("~/server/repositories/courses.server");
let members: typeof import("~/server/repositories/courseMembers.server");
let shares: typeof import("~/server/repositories/shares.server");
let detail: typeof import("~/routes/courses.$id");
let shared: typeof import("~/routes/courses.shared.$id");
let team = "";

beforeAll(async () => {
  courses = await import("~/server/repositories/courses.server");
  members = await import("~/server/repositories/courseMembers.server");
  shares = await import("~/server/repositories/shares.server");
  detail = await import("~/routes/courses.$id");
  shared = await import("~/routes/courses.shared.$id");
  const users = await import("~/server/repositories/users.server");
  const teams = await import("~/server/repositories/teams.server");
  for (const [id, name] of [
    ["card-a", "Anna"],
    ["card-b", "Bram"],
    ["card-c", "Cas"],
  ] as const)
    await users.createUser({ id, name, passwordHash: "x", role: "teacher" });
  team = (await teams.createTeam("Informatica")).id;
  await teams.addMember(team, "card-a");
  await teams.addMember(team, "card-b");
});

beforeEach(() => signInAs({ id: "card-a" }));

type Result = Record<string, unknown>;

function request(path: string, fields: [string, string][], locale = "nl") {
  return signedRequest(`http://localhost${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: `lang=${locale}` },
    body: new URLSearchParams(fields).toString(),
  });
}

const post = (id: string, fields: [string, string][], locale = "nl") =>
  detail.action({
    request: request(`/courses/${id}`, fields, locale),
    params: { id },
  } as never) as Promise<Result>;

const postShared = (id: string, fields: [string, string][]) =>
  shared.action({
    request: request(`/courses/shared/${id}`, fields),
    params: { id },
  } as never) as Promise<Result>;

const workshop = (outcomes: CourseData["outcomes"] = []): CourseData => ({
  size: "workshop",
  outcomes,
  activities: [],
  assessments: [],
});

const dataOf = async (userId: string, id: string) => (await courses.getCourse(userId, id))!.data;

describe("duplicating a card on the course page", () => {
  it("puts a copy right after it and says so", async () => {
    const c = await courses.createCourse("card-a", { name: "Databases", data: alignedCourse() });
    const r = await post(c.id, [
      ["intent", "duplicate-card"],
      ["id", ACT1],
    ]);
    expect(r).toEqual({
      ok: true,
      intent: "duplicate-card",
      message: "Er staat een kopie van Les normaliseren naast.",
    });
    const titles = (await dataOf("card-a", c.id)).activities.map((a) => a.title);
    expect(titles).toEqual(["Les normaliseren", "Les normaliseren (kopie)", "Opdracht datamodel"]);
  });

  it("refuses a second card in a single lesson", async () => {
    const single: CourseData = {
      ...workshop(),
      size: "lesson",
      activities: [{ ...alignedCourse().activities[0]!, outcomeIds: [] }],
    };
    const c = await courses.createCourse("card-a", { name: "Losse les", data: single });
    expect(
      await post(c.id, [
        ["intent", "duplicate-card"],
        ["id", ACT1],
      ]),
    ).toEqual({
      ok: false,
      intent: "duplicate-card",
      error:
        "Een losse les of losse toets heeft één kaart. Kopieer hem naar een workshop of cursus.",
    });
    expect((await dataOf("card-a", c.id)).activities).toHaveLength(1);
  });

  it("names the copy in the teacher's language, and refuses an unknown card", async () => {
    const c = await courses.createCourse("card-a", { name: "Databases", data: alignedCourse() });
    await post(
      c.id,
      [
        ["intent", "duplicate-card"],
        ["id", TEST1],
      ],
      "en",
    );
    expect((await dataOf("card-a", c.id)).assessments.at(-1)?.title).toBe("Eindopdracht (copy)");
    expect(
      await post(c.id, [
        ["intent", "duplicate-card"],
        ["id", "nope"],
      ]),
    ).toMatchObject({
      ok: false,
      intent: "duplicate-card",
    });
  });
});

describe("switching a card off and on", () => {
  it("keeps the card, marks it inactive, and takes it out of the check", async () => {
    const c = await courses.createCourse("card-a", { name: "Databases", data: alignedCourse() });
    const r = await post(c.id, [
      ["intent", "set-card-active"],
      ["id", ACT2],
      ["active", "no"],
    ]);
    expect(r).toEqual({
      ok: true,
      intent: "set-card-active",
      message: "Opdracht datamodel staat op niet actief en telt nergens meer mee.",
    });
    expect((await dataOf("card-a", c.id)).activities[1]).toMatchObject({
      id: ACT2,
      inactive: true,
    });
    const page = (await detail.loader({
      request: signedRequest(`http://localhost/courses/${c.id}`),
      params: { id: c.id },
    } as never)) as { findings: { code: string; outcomeId?: string }[] };
    expect(page.findings).toContainEqual(
      expect.objectContaining({ code: "outcome-not-taught", outcomeId: LO1 }),
    );

    expect(
      await post(c.id, [
        ["intent", "set-card-active"],
        ["id", ACT2],
        ["active", "yes"],
      ]),
    ).toMatchObject({ ok: true, message: "Opdracht datamodel telt weer mee." });
    expect((await dataOf("card-a", c.id)).activities[1]).not.toHaveProperty("inactive");
  });

  it("is open to an editor of the course, like the rest of its content", async () => {
    const c = await courses.createCourse("card-a", { name: "Databases", data: alignedCourse() });
    await members.setCourseMember("card-a", c.id, "card-b", "editor");
    await signInAs({ id: "card-b" });
    expect(
      await post(c.id, [
        ["intent", "set-card-active"],
        ["id", ACT1],
        ["active", "no"],
      ]),
    ).toMatchObject({ ok: true });
  });
});

describe("copying a card to another design", () => {
  it("offers the other designs the caller may change, with what each can hold", async () => {
    const source = await courses.createCourse("card-a", { name: "Bron", data: alignedCourse() });
    const own = await courses.createCourse("card-a", {
      name: "Toets",
      data: { ...workshop(), size: "test" },
    });
    const theirs = await courses.createCourse("card-b", { name: "Van Bram", data: workshop() });
    await members.setCourseMember("card-b", theirs.id, "card-a", "editor");
    await courses.createCourse("card-c", { name: "Van Cas", data: workshop() });
    const page = (await detail.loader({
      request: signedRequest(`http://localhost/courses/${source.id}`),
      params: { id: source.id },
    } as never)) as { copyTargets: { id: string; name: string; accepts: string[] }[] };
    expect(page.copyTargets).toEqual(
      expect.arrayContaining([
        { id: own.id, name: "Toets", accepts: ["assessment"] },
        { id: theirs.id, name: "Van Bram", accepts: ["activity", "assessment"] },
      ]),
    );
    expect(page.copyTargets.map((t) => t.name)).not.toContain("Van Cas");
    expect(page.copyTargets.map((t) => t.id)).not.toContain(source.id);
  });

  it("does not offer an archived design (design routes, part 4)", async () => {
    const { setCourseArchived } = await import("~/server/repositories/courseArchive.server");
    const source = await courses.createCourse("card-a", { name: "Bron 2", data: alignedCourse() });
    const old = await courses.createCourse("card-a", { name: "Gearchiveerd", data: workshop() });
    await setCourseArchived("card-a", old.id, true);
    const page = (await detail.loader({
      request: signedRequest(`http://localhost/courses/${source.id}`),
      params: { id: source.id },
    } as never)) as { copyTargets: { name: string }[] };
    expect(page.copyTargets.map((t) => t.name)).not.toContain("Gearchiveerd");
  });

  it("copies straight away when every outcome has a place, and leaves the original", async () => {
    const source = await courses.createCourse("card-a", { name: "Bron", data: alignedCourse() });
    const target = await courses.createCourse("card-a", {
      name: "Workshop SQL",
      data: workshop([{ id: "w-1", text: "Je legt normaliseren uit" }]),
    });
    const r = await post(source.id, [
      ["intent", "copy-card-to"],
      ["id", ACT1],
      ["targetId", target.id],
    ]);
    expect(r).toEqual({
      ok: true,
      intent: "copy-card-to",
      message: "Gekopieerd naar Workshop SQL.",
    });
    const copied = await dataOf("card-a", target.id);
    expect(copied.activities).toEqual([
      expect.objectContaining({ title: "Les normaliseren", outcomeIds: ["w-1"] }),
    ]);
    expect(copied.activities[0]).not.toHaveProperty("week");
    expect(await dataOf("card-a", source.id)).toEqual(alignedCourse());
  });

  it("asks per outcome where it goes when the target has others, then copies as chosen", async () => {
    const source = await courses.createCourse("card-a", { name: "Bron", data: alignedCourse() });
    const target = await courses.createCourse("card-a", {
      name: "Cursus SQL",
      data: {
        outcomes: [{ id: "s-1", text: "Je bevraagt een database." }],
        activities: [],
        assessments: [],
      },
    });
    const ask = await post(source.id, [
      ["intent", "copy-card-to"],
      ["id", TEST1],
      ["targetId", target.id],
    ]);
    expect(ask).toEqual({
      ok: true,
      intent: "copy-card-to",
      ask: {
        cardId: TEST1,
        targetId: target.id,
        targetName: "Cursus SQL",
        outcomes: [
          { id: LO1, text: "Je ontwerpt een datamodel.", choice: "new" },
          { id: LO2, text: "Je legt normaliseren uit.", choice: "new" },
        ],
        options: [{ id: "s-1", text: "Je bevraagt een database." }],
      },
    });
    expect((await dataOf("card-a", target.id)).assessments).toEqual([]);

    const r = await post(source.id, [
      ["intent", "copy-card-to"],
      ["id", TEST1],
      ["targetId", target.id],
      ["confirm", "1"],
      [`outcome:${LO1}`, "s-1"],
      [`outcome:${LO2}`, "new"],
    ]);
    expect(r).toMatchObject({ ok: true, message: "Gekopieerd naar Cursus SQL." });
    const copied = await dataOf("card-a", target.id);
    expect(copied.outcomes.map((o) => o.text)).toEqual([
      "Je bevraagt een database.",
      "Je legt normaliseren uit.",
    ]);
    expect(copied.assessments[0]).toMatchObject({ title: "Eindopdracht", week: 4 });
    expect(copied.assessments[0]?.coverage.map((c) => c.outcomeId)).toEqual([
      "s-1",
      copied.outcomes[1]?.id,
    ]);
  });

  it("refuses a design the caller may not change, a size that cannot hold it, and itself", async () => {
    const source = await courses.createCourse("card-a", { name: "Bron", data: alignedCourse() });
    const stranger = await courses.createCourse("card-c", { name: "Van Cas", data: workshop() });
    const lesson = await courses.createCourse("card-a", {
      name: "Losse les",
      data: { ...workshop(), size: "lesson" },
    });
    const copy = (targetId: string, id = TEST1) =>
      post(source.id, [
        ["intent", "copy-card-to"],
        ["id", id],
        ["targetId", targetId],
      ]);
    expect(await copy(stranger.id)).toEqual({
      ok: false,
      intent: "copy-card-to",
      error: "Dat ontwerp of die kaart is er niet (meer), of je mag er niets aan veranderen.",
    });
    expect(await copy(lesson.id)).toEqual({
      ok: false,
      intent: "copy-card-to",
      error:
        "Losse les kan deze kaart niet bevatten: een losse les heeft geen toets, een losse toets geen les, en elk maar één kaart.",
    });
    expect(await copy(source.id)).toMatchObject({ ok: false, intent: "copy-card-to" });
    expect((await dataOf("card-c", stranger.id)).assessments).toEqual([]);
  });

  it("copies from a colleague's design shared with the team into an own one", async () => {
    const theirs = await courses.createCourse("card-b", {
      name: "Van Bram",
      data: alignedCourse(),
    });
    await shares.shareItem("card-b", "course", theirs.id, team);
    const mine = await courses.createCourse("card-a", { name: "Mijn workshop", data: workshop() });
    const page = (await shared.loader({
      request: signedRequest(`http://localhost/courses/shared/${theirs.id}`),
      params: { id: theirs.id },
    } as never)) as { copyTargets: { id: string }[] };
    expect(page.copyTargets.map((t) => t.id)).toContain(mine.id);

    const r = await postShared(theirs.id, [
      ["intent", "copy-card-to"],
      ["id", ACT2],
      ["targetId", mine.id],
    ]);
    expect(r).toMatchObject({ ok: true, message: "Gekopieerd naar Mijn workshop." });
    const copied = await dataOf("card-a", mine.id);
    expect(copied.activities[0]?.title).toBe("Opdracht datamodel");
    expect(copied.outcomes.map((o) => o.text)).toEqual(["Je ontwerpt een datamodel."]);
    // The colleague's design stays as it was, and only reading gives no way to change it.
    expect((await courses.getCourse("card-b", theirs.id))?.data).toEqual(alignedCourse());
    expect(
      await postShared(theirs.id, [
        ["intent", "duplicate-card"],
        ["id", ACT2],
      ]),
    ).toMatchObject({ ok: false });
  });

  it("copies nothing from a design that is not shared with the caller", async () => {
    const hidden = await courses.createCourse("card-c", { name: "Geheim", data: alignedCourse() });
    const mine = await courses.createCourse("card-a", { name: "Mijn workshop", data: workshop() });
    const r = await postShared(hidden.id, [
      ["intent", "copy-card-to"],
      ["id", ACT2],
      ["targetId", mine.id],
    ]);
    expect(r).toMatchObject({ ok: false });
    expect((await dataOf("card-a", mine.id)).activities).toEqual([]);
  });
});
