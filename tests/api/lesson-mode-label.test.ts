import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { signInAs, signedRequest } from "../helpers/session";
import type { CourseData } from "~/lib/courses/types";

// Seam: the teach and presenter loaders with a label in the address ("batch 1"), and the
// labels the teacher used before, offered again with one tap. Only the teacher's own.
let courses: typeof import("~/server/repositories/courses.server");
let teach: typeof import("~/routes/courses.$id.lessons.$lessonId.teach");
let screen: typeof import("~/routes/courses.$id.lessons.$lessonId.screen");
let courseId = "";

const data: CourseData = {
  outcomes: [],
  activities: [
    {
      id: "l1",
      title: "Normaliseren",
      kind: "lesson",
      outcomeIds: [],
      methods: [{ methodId: "lecture", minutes: 20 }],
    },
  ],
  assessments: [],
};

beforeAll(async () => {
  courses = await import("~/server/repositories/courses.server");
  teach = await import("~/routes/courses.$id.lessons.$lessonId.teach");
  screen = await import("~/routes/courses.$id.lessons.$lessonId.screen");
  await signInAs({ id: "lml-b" });
  await signInAs({ id: "lml-a" });
  courseId = (await courses.createCourse("lml-a", { name: "Databases", data })).id;
});

beforeEach(async () => {
  await signInAs({ id: "lml-a" });
});

type Page = typeof teach | typeof screen;
const load = <P extends Page>(page: P, query = "") =>
  (page.loader as P["loader"])({
    request: signedRequest(`http://localhost/courses/${courseId}/lessons/l1/teach${query}`),
    params: { id: courseId, lessonId: "l1" },
  } as never) as ReturnType<P["loader"]>;

const save = (label?: string) =>
  teach.action({
    request: signedRequest(`http://localhost/courses/${courseId}/lessons/l1/teach`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        intent: "save-run",
        look: JSON.stringify({
          phases: [{ methodId: "lecture", plan: 20, used: 20 }],
          minutes: 20,
          notes: [],
          statements: [],
          ...(label ? { label } : {}),
        }),
      }).toString(),
    }),
    params: { id: courseId, lessonId: "l1" },
  } as never);

describe("a lesson given for a label", () => {
  it("reads the label from the address, for the teacher page and the presenter screen", async () => {
    expect((await load(teach, "?label=%20batch%20%201")).label).toBe("batch 1");
    expect((await load(screen, "?label=batch%201")).label).toBe("batch 1");
    expect((await load(teach)).label).toBeNull();
  });

  it("offers the labels used before, newest first, each once", async () => {
    expect((await load(teach)).labels).toEqual([]);
    await save("batch 1");
    await save("batch 2");
    await save();
    await save("batch 1");
    expect((await load(teach)).labels).toEqual(["batch 1", "batch 2"]);
  });

  it("offers nobody else's labels", async () => {
    await signInAs({ id: "lml-b" });
    await courses.createCourse("lml-b", { name: "Eigen", data });
    const own = await import("~/server/repositories/lessonRuns.server");
    expect(await own.lessonRunLabels("lml-b", courseId, "l1")).toEqual([]);
  });
});

describe("looking back per group", () => {
  it("shows the last time of this group, and the other groups beside it", async () => {
    await save("batch 1");
    await save("batch 2");
    const page = await load(teach, "?label=batch%201");
    expect(page.last?.look.label).toBe("batch 1");
    expect(page.others.map((o) => o.label)).toContain("batch 2");
    expect(page.others.map((o) => o.label)).not.toContain("batch 1");
  });
});
