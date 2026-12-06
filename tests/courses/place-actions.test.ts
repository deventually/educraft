import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { signInAs, signedRequest } from "../helpers/session";
import { alignedCourse, LO2 } from "./fixtures";
import type { CourseData } from "~/lib/courses/types";

// Isolated in-memory SQLite before any server module loads.
process.env.DATABASE_URL = "file::memory:";

let courses: typeof import("~/server/repositories/courses.server");
let members: typeof import("~/server/repositories/courseMembers.server");
let runs: typeof import("~/server/repositories/lessonRuns.server");
let reviews: typeof import("~/server/repositories/agentReviews.server");
let gens: typeof import("~/server/repositories/generations.server");
let detail: typeof import("~/routes/courses.$id");
let shared: typeof import("~/routes/courses.shared.$id");
let shares: typeof import("~/server/repositories/shares.server");
let team = "";

beforeAll(async () => {
  courses = await import("~/server/repositories/courses.server");
  members = await import("~/server/repositories/courseMembers.server");
  runs = await import("~/server/repositories/lessonRuns.server");
  reviews = await import("~/server/repositories/agentReviews.server");
  gens = await import("~/server/repositories/generations.server");
  detail = await import("~/routes/courses.$id");
  shared = await import("~/routes/courses.shared.$id");
  shares = await import("~/server/repositories/shares.server");
  const users = await import("~/server/repositories/users.server");
  const teams = await import("~/server/repositories/teams.server");
  for (const [id, name] of [
    ["pl-a", "Anna"],
    ["pl-b", "Bram"],
  ] as const)
    await users.createUser({ id, name, passwordHash: "x", role: "teacher" });
  team = (await teams.createTeam("Informatica")).id;
  await teams.addMember(team, "pl-a");
  await teams.addMember(team, "pl-b");
});

beforeEach(() => signInAs({ id: "pl-a" }));

type Result = Record<string, unknown>;

const post = async (id: string, fields: [string, string][]) => {
  try {
    return (await detail.action({
      request: signedRequest(`http://localhost/courses/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: "lang=nl" },
        body: new URLSearchParams(fields).toString(),
      }),
      params: { id },
    } as never)) as Result | Response;
  } catch (thrown) {
    if (thrown instanceof Response) return thrown;
    throw thrown;
  }
};

/** A workshop of a lesson and a test; its first outcome reads like the course's LO2. */
const workshop = (): CourseData => ({
  size: "workshop",
  schedule: { sessionMinutes: 90 },
  outcomes: [
    { id: "w-lo-a", text: "Je legt normaliseren uit." },
    { id: "w-lo-b", text: "Je tekent een ERD." },
  ],
  activities: [{ id: "w-act", title: "ERD-les", kind: "lesson", outcomeIds: ["w-lo-a"] }],
  assessments: [
    { id: "w-test", title: "ERD-check", kind: "formative", coverage: [{ outcomeId: "w-lo-b" }] },
  ],
});

/** A single lesson whose one outcome is the course's LO2 by text: no question needed. */
const lesson = (): CourseData => ({
  size: "lesson",
  outcomes: [{ id: "l-lo", text: "Je legt normaliseren uit." }],
  activities: [{ id: "l-act", title: "Losse les", kind: "lesson", outcomeIds: ["l-lo"] }],
  assessments: [],
});

const dataOf = async (userId: string, id: string) => (await courses.getCourse(userId, id))?.data;

const place = (
  id: string,
  targetId: string,
  mode: "move" | "copy",
  extra: [string, string][] = [],
) => post(id, [["intent", "place-in-course"], ["targetId", targetId], ["mode", mode], ...extra]);

const look = { phases: [], minutes: 50, notes: [], statements: [] };

describe("the course page offers the courses a design can go into", () => {
  it("lists only courses, and only for a workshop, single lesson or single test", async () => {
    const course = await courses.createCourse("pl-a", { name: "Databases", data: alignedCourse() });
    await courses.createCourse("pl-a", { name: "Andere workshop", data: workshop() });
    const mine = await courses.createCourse("pl-a", { name: "Workshop", data: workshop() });
    const page = (await detail.loader({
      request: signedRequest(`http://localhost/courses/${mine.id}`),
      params: { id: mine.id },
    } as never)) as { placeTargets: { id: string; move: boolean }[] };
    expect(page.placeTargets.map((t) => t.id)).toContain(course.id);
    expect(page.placeTargets.every((t) => t.id !== mine.id)).toBe(true);
    const ofCourse = (await detail.loader({
      request: signedRequest(`http://localhost/courses/${course.id}`),
      params: { id: course.id },
    } as never)) as { placeTargets: unknown[] };
    expect(ofCourse.placeTargets).toEqual([]);
  });
});

describe("moving a design into a course", () => {
  it("moves a lesson with its linked work and lesson runs, and the design is gone", async () => {
    const course = await courses.createCourse("pl-a", { name: "Databases", data: alignedCourse() });
    const mine = await courses.createCourse("pl-a", { name: "Losse les", data: lesson() });
    const g = await gens.saveGeneration({
      userId: "pl-a",
      toolSlug: "lesson-plan",
      input: {},
      outputMarkdown: "# Les",
      model: "test",
      outputLanguage: "nl",
    } as never);
    await courses.linkGeneration("pl-a", mine.id, g.id, "l-act");
    await runs.saveLessonRun("pl-a", mine.id, "l-act", look);
    const saved = await reviews.saveReview("pl-a", {
      courseId: mine.id,
      agentId: "assessment",
      model: "claude-test",
      findings: [{ severity: "info", message: "Kort.", suggestion: "" }],
    });
    await reviews.decideFinding("pl-a", {
      reviewId: saved!.id,
      findingId: "f1",
      decision: "rejected",
    });

    const r = await place(mine.id, course.id, "move", [["week", "3"]]);
    expect(r).toBeInstanceOf(Response);
    expect((r as Response).headers.get("Location")).toBe(`/courses/${course.id}`);

    expect(await courses.getCourse("pl-a", mine.id)).toBeNull();
    const d = await dataOf("pl-a", course.id);
    expect(d?.activities.find((a) => a.id === "l-act")).toMatchObject({
      week: 3,
      outcomeIds: [LO2],
    });
    expect(await courses.listLinkedWork("pl-a", course.id)).toEqual([
      expect.objectContaining({ generationId: g.id, itemId: "l-act" }),
    ]);
    expect(await runs.lastLessonRun("pl-a", course.id, "l-act")).not.toBeNull();
    // A rejected finding never comes back: the course has it now.
    expect(await reviews.listRejectedFindings("pl-a", course.id)).toEqual([{ message: "Kort." }]);
  });

  it("asks where an outcome goes when the course has no twin, then uses the answer", async () => {
    const course = await courses.createCourse("pl-a", { name: "Databases", data: alignedCourse() });
    const mine = await courses.createCourse("pl-a", { name: "Workshop ERD", data: workshop() });
    const asked = (await place(mine.id, course.id, "move")) as Result;
    expect(asked).toMatchObject({
      ok: true,
      intent: "place-in-course",
      ask: {
        targetId: course.id,
        targetName: "Databases",
        mode: "move",
        outcomes: [
          { id: "w-lo-a", text: "Je legt normaliseren uit.", choice: LO2 },
          { id: "w-lo-b", text: "Je tekent een ERD.", choice: "new" },
        ],
      },
    });
    expect(await courses.getCourse("pl-a", mine.id)).not.toBeNull();

    const r = await place(mine.id, course.id, "move", [
      ["confirm", "1"],
      ["outcome:w-lo-a", LO2],
      ["outcome:w-lo-b", LO2],
    ]);
    expect(r).toBeInstanceOf(Response);
    const d = await dataOf("pl-a", course.id);
    expect(d?.blocks?.map((b) => b.name)).toEqual(["Workshop ERD"]);
    expect(d?.assessments.find((a) => a.id === "w-test")?.coverage).toEqual([{ outcomeId: LO2 }]);
    expect(d?.outcomes).toHaveLength(2);
  });

  it("is for the owner of the design, into a course they manage: an editor gets a refusal", async () => {
    const theirs = await courses.createCourse("pl-b", { name: "Les van Bram", data: lesson() });
    await members.setCourseMember("pl-b", theirs.id, "pl-a", "editor");
    const course = await courses.createCourse("pl-a", { name: "Databases", data: alignedCourse() });
    expect(await place(theirs.id, course.id, "move")).toMatchObject({
      ok: false,
      intent: "place-in-course",
      error:
        "Alleen de eigenaar kan een ontwerp verplaatsen of losmaken. Je kunt het wel kopiëren.",
    });
    expect(await courses.getCourse("pl-b", theirs.id)).not.toBeNull();

    const theirCourse = await courses.createCourse("pl-b", {
      name: "Cursus Bram",
      data: alignedCourse(),
    });
    await members.setCourseMember("pl-b", theirCourse.id, "pl-a", "editor");
    const mine = await courses.createCourse("pl-a", { name: "Mijn les", data: lesson() });
    expect(await place(mine.id, theirCourse.id, "move")).toMatchObject({ ok: false });
    expect(await courses.getCourse("pl-a", mine.id)).not.toBeNull();
  });

  it("does not let a co-owner move the owner's design away: they copy it (deel 7)", async () => {
    const theirs = await courses.createCourse("pl-b", { name: "Les van Bram", data: lesson() });
    await members.setCourseMember("pl-b", theirs.id, "pl-a", "co-owner");
    const course = await courses.createCourse("pl-a", { name: "Databases", data: alignedCourse() });
    expect(await place(theirs.id, course.id, "move")).toMatchObject({
      ok: false,
      error:
        "Alleen de eigenaar kan een ontwerp verplaatsen of losmaken. Je kunt het wel kopiëren.",
    });
    expect(await courses.getCourse("pl-b", theirs.id)).not.toBeNull();
    expect(await place(theirs.id, course.id, "copy")).toMatchObject({ ok: true });
  });

  it("lets the owner move into a course they co-own", async () => {
    const theirCourse = await courses.createCourse("pl-b", {
      name: "Cursus Bram",
      data: alignedCourse(),
    });
    await members.setCourseMember("pl-b", theirCourse.id, "pl-a", "co-owner");
    const mine = await courses.createCourse("pl-a", { name: "Mijn les", data: lesson() });
    expect(await place(mine.id, theirCourse.id, "move")).toBeInstanceOf(Response);
    expect(await courses.getCourse("pl-a", mine.id)).toBeNull();
  });

  it("refuses a target that is not a course or not the caller's", async () => {
    const mine = await courses.createCourse("pl-a", { name: "Mijn les", data: lesson() });
    const other = await courses.createCourse("pl-a", { name: "Workshop", data: workshop() });
    const stranger = await courses.createCourse("pl-b", {
      name: "Van Bram",
      data: alignedCourse(),
    });
    expect(await place(mine.id, other.id, "move")).toMatchObject({ ok: false });
    expect(await place(mine.id, stranger.id, "copy")).toMatchObject({ ok: false });
    expect(await place(mine.id, mine.id, "copy")).toMatchObject({ ok: false });
    expect(await dataOf("pl-b", stranger.id)).toEqual(alignedCourse());
  });
});

describe("copying a design into a course", () => {
  it("leaves the design as it is, also for an editor of it", async () => {
    const theirs = await courses.createCourse("pl-b", { name: "Les van Bram", data: lesson() });
    await members.setCourseMember("pl-b", theirs.id, "pl-a", "editor");
    const course = await courses.createCourse("pl-a", { name: "Databases", data: alignedCourse() });
    expect(await place(theirs.id, course.id, "copy")).toEqual({
      ok: true,
      intent: "place-in-course",
      message: "Er staat een kopie in Databases.",
    });
    expect((await dataOf("pl-b", theirs.id))?.activities.map((a) => a.id)).toEqual(["l-act"]);
    const d = await dataOf("pl-a", course.id);
    expect(d?.activities.map((a) => a.title)).toContain("Losse les");
    expect(d?.activities.some((a) => a.id === "l-act")).toBe(false);
  });
});

describe("taking a card or a workshop out of a course", () => {
  const detach = (id: string, cardId: string) =>
    post(id, [
      ["intent", "detach-card"],
      ["id", cardId],
    ]);

  it("makes a block a workshop of the caller's own again, with their linked work", async () => {
    const course = await courses.createCourse("pl-a", { name: "Databases", data: alignedCourse() });
    const mine = await courses.createCourse("pl-a", { name: "Workshop ERD", data: workshop() });
    await place(mine.id, course.id, "move", [
      ["confirm", "1"],
      ["outcome:w-lo-a", LO2],
      ["outcome:w-lo-b", "new"],
    ]);
    const g = await gens.saveGeneration({
      userId: "pl-a",
      toolSlug: "lesson-plan",
      input: {},
      outputMarkdown: "# Les",
      model: "test",
      outputLanguage: "nl",
    } as never);
    await courses.linkGeneration("pl-a", course.id, g.id, "w-act");
    await runs.saveLessonRun("pl-a", course.id, "w-act", look);

    expect(await detach(course.id, "w-test")).toEqual({
      ok: true,
      intent: "detach-card",
      message: "Workshop ERD staat nu los. Je vindt het onder Ontwerpen.",
    });
    const left = await dataOf("pl-a", course.id);
    expect(left?.activities.map((a) => a.id)).toEqual(alignedCourse().activities.map((a) => a.id));
    expect(left?.blocks ?? []).toEqual([]);
    const loose = (await courses.listCourses("pl-a")).find(
      (c) => c.name === "Workshop ERD" && c.id !== course.id,
    );
    expect(loose?.data.size).toBe("workshop");
    expect(loose?.data.activities.map((a) => a.id)).toEqual(["w-act"]);
    expect(await courses.listLinkedWork("pl-a", loose!.id)).toEqual([
      expect.objectContaining({ generationId: g.id, itemId: "w-act" }),
    ]);
    expect(await courses.listLinkedWork("pl-a", course.id)).toEqual([]);
    expect(await runs.lastLessonRun("pl-a", loose!.id, "w-act")).not.toBeNull();
  });

  it("is not for an editor of the course", async () => {
    const theirs = await courses.createCourse("pl-b", {
      name: "Cursus Bram",
      data: alignedCourse(),
    });
    await members.setCourseMember("pl-b", theirs.id, "pl-a", "editor");
    expect(await detach(theirs.id, "act-1")).toMatchObject({ ok: false, intent: "detach-card" });
    expect(await dataOf("pl-b", theirs.id)).toEqual(alignedCourse());
  });
});

describe("copying a colleague's shared design into a course (deel 7)", () => {
  const postShared = async (id: string, fields: [string, string][]) =>
    (await shared.action({
      request: signedRequest(`http://localhost/courses/shared/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: "lang=nl" },
        body: new URLSearchParams(fields).toString(),
      }),
      params: { id },
    } as never)) as Result;

  it("offers the caller's courses and copies the whole design, never moves it", async () => {
    const theirs = await courses.createCourse("pl-b", {
      name: "Workshop van Bram",
      data: workshop(),
    });
    await shares.shareItem("pl-b", "course", theirs.id, team);
    const course = await courses.createCourse("pl-a", {
      name: "Mijn cursus",
      data: alignedCourse(),
    });
    const page = (await shared.loader({
      request: signedRequest(`http://localhost/courses/shared/${theirs.id}`),
      params: { id: theirs.id },
    } as never)) as { placeTargets: { id: string; move: boolean }[] };
    expect(page.placeTargets).toContainEqual({ id: course.id, name: "Mijn cursus", move: false });

    const fields: [string, string][] = [
      ["intent", "place-in-course"],
      ["targetId", course.id],
      ["confirm", "1"],
      ["outcome:w-lo-a", LO2],
      ["outcome:w-lo-b", "new"],
    ];
    expect(await postShared(theirs.id, [...fields, ["mode", "move"]])).toMatchObject({ ok: false });
    expect(await postShared(theirs.id, [...fields, ["mode", "copy"]])).toEqual({
      ok: true,
      intent: "place-in-course",
      message: "Er staat een kopie in Mijn cursus.",
    });
    const d = await dataOf("pl-a", course.id);
    expect(d?.blocks?.map((b) => b.name)).toEqual(["Workshop van Bram"]);
    expect(d?.activities.find((a) => a.title === "ERD-les")?.copiedFrom).toMatchObject({
      designId: theirs.id,
      name: "Workshop van Bram",
    });
    expect(await dataOf("pl-b", theirs.id)).toEqual(workshop());
  });
});
