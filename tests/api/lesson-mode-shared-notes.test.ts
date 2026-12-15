import { beforeAll, describe, expect, it } from "vitest";
import { signInAs, signedRequest } from "../helpers/session";
import type { CourseData } from "~/lib/courses/types";

process.env.DATABASE_URL = "file::memory:";

// Sharing lesson notes with the colleagues who give the same course (BESLUIT-2026-12-09-1).
let courses: typeof import("~/server/repositories/courses.server");
let members: typeof import("~/server/repositories/courseMembers.server");
let teams: typeof import("~/server/repositories/teams.server");
let teach: typeof import("~/routes/courses.$id.lessons.$lessonId.teach");
let courseId = "";

const OWNER = { id: "lsn-owner", name: "Olga Eigenaar" };
const EDITOR = { id: "lsn-editor", name: "Eva Bewerker" };
const STRANGER = { id: "lsn-stranger", name: "Sam Buiten" };

const data: CourseData = {
  outcomes: [],
  activities: [
    {
      id: "l1",
      title: "Normaliseren",
      kind: "lesson",
      outcomeIds: [],
      methods: [{ methodId: "exit-ticket", minutes: 5 }],
    },
  ],
  assessments: [],
};

const look = {
  phases: [{ methodId: "exit-ticket", plan: 5, used: 6 }],
  minutes: 6,
  label: "batch 2",
  notes: ["Eigen herinnering", "Voorbeeld met bibliotheek werkte goed"],
  statements: [],
};

const url = `http://localhost/courses/:id/lessons/l1/teach`;
const load = () =>
  teach.loader({
    request: signedRequest(url.replace(":id", courseId)),
    params: { id: courseId, lessonId: "l1" },
  } as never) as ReturnType<typeof teach.loader>;
const post = (fields: Record<string, string>) =>
  teach.action({
    request: signedRequest(url.replace(":id", courseId), {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(fields).toString(),
    }),
    params: { id: courseId, lessonId: "l1" },
  } as never);

beforeAll(async () => {
  courses = await import("~/server/repositories/courses.server");
  members = await import("~/server/repositories/courseMembers.server");
  teams = await import("~/server/repositories/teams.server");
  teach = await import("~/routes/courses.$id.lessons.$lessonId.teach");
  await signInAs(STRANGER);
  await signInAs(EDITOR);
  await signInAs(OWNER);
  const team = await teams.createTeam("Gedeelde notities");
  await teams.addMember(team.id, OWNER.id);
  await teams.addMember(team.id, EDITOR.id);
  courseId = (await courses.createCourse(OWNER.id, { name: "Databases", data })).id;
  await members.setCourseMember(OWNER.id, courseId, EDITOR.id, "editor");
});

describe("sharing lesson notes with colleagues", () => {
  it("keeps the ticked notes for the colleagues of the course, with the teacher's name", async () => {
    await signInAs(EDITOR);
    expect(
      await post({ intent: "save-run", look: JSON.stringify(look), share: JSON.stringify([1]) }),
    ).toEqual({ ok: true, intent: "save-run" });
    await signInAs(OWNER);
    const page = await load();
    expect(page.colleagues).toEqual([
      {
        author: "Eva Bewerker",
        label: "batch 2",
        at: expect.any(String),
        notes: ["Voorbeeld met bibliotheek werkte goed"],
      },
    ]);
  });

  it("tells the teacher which of their own notes are shared, and not their own as a colleague's", async () => {
    await signInAs(EDITOR);
    const page = await load();
    expect(page.colleagues).toEqual([]);
    expect(page.last).toBeNull(); // no label in the address: the batch 2 time is another group
    const other = page.others.find((o) => o.label === "batch 2");
    expect(other).toBeDefined();
  });

  it("lets the teacher share or take back a note later", async () => {
    await signInAs(EDITOR);
    const page = await teach.loader({
      request: signedRequest(`${url.replace(":id", courseId)}?label=batch%202`),
      params: { id: courseId, lessonId: "l1" },
    } as never);
    expect(page.last?.shared).toEqual([1]);
    const runId = page.last?.id ?? "";
    expect(await post({ intent: "share-note", run: runId, note: "1", shared: "false" })).toEqual({
      ok: true,
      intent: "share-note",
    });
    await signInAs(OWNER);
    expect((await load()).colleagues).toEqual([]);
    expect(await post({ intent: "share-note", run: runId, note: "0", shared: "true" })).toEqual({
      ok: false,
      intent: "share-note",
    });
  });

  it("saves nothing when the share list does not parse", async () => {
    await signInAs(EDITOR);
    expect(await post({ intent: "save-run", look: JSON.stringify(look), share: '["x"]' })).toEqual({
      ok: false,
      intent: "save-run",
    });
  });

  it("shares nothing with a teacher outside the course", async () => {
    await signInAs(STRANGER);
    await expect(load()).rejects.toBeInstanceOf(Response);
  });
});
