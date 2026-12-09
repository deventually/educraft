import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { signInAs, signedRequest } from "../helpers/session";
import type { CourseData } from "~/lib/courses/types";

process.env.DATABASE_URL = "file::memory:";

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
      goal: "De student normaliseert een datamodel.",
      outcomeIds: [],
      methods: [
        { methodId: "retrieval-quiz", minutes: 10, note: "de ERD's van vorige week" },
        { methodId: "exit-ticket", minutes: 5 },
      ],
    },
    { id: "l2", title: "Zonder werkvormen", kind: "lesson", outcomeIds: [] },
    {
      id: "o1",
      title: "Opdracht",
      kind: "assignment",
      outcomeIds: [],
      methods: [{ methodId: "lecture" }],
    },
  ],
  assessments: [],
  schedule: { sessionMinutes: 90 },
};

beforeAll(async () => {
  courses = await import("~/server/repositories/courses.server");
  teach = await import("~/routes/courses.$id.lessons.$lessonId.teach");
  screen = await import("~/routes/courses.$id.lessons.$lessonId.screen");
  await signInAs({ id: "lm-b" });
  await signInAs({ id: "lm-a" });
  courseId = (await courses.createCourse("lm-a", { name: "Databases", data })).id;
});

beforeEach(async () => {
  await signInAs({ id: "lm-a" });
});

type Page = typeof teach | typeof screen;
const load = <P extends Page>(page: P, lessonId: string, id = courseId) =>
  (page.loader as P["loader"])({
    request: signedRequest(`http://localhost/courses/${id}/lessons/${lessonId}/teach`),
    params: { id, lessonId },
  } as never) as ReturnType<P["loader"]>;

async function status(p: Promise<unknown>): Promise<number | undefined> {
  try {
    await p;
    return undefined;
  } catch (e) {
    return e instanceof Response ? e.status : -1;
  }
}

describe("lesson mode pages", () => {
  it("give the lesson, its methods and the lesson length to the teacher", async () => {
    const page = await load(teach, "l1");
    expect(page.course).toEqual({ id: courseId, name: "Databases" });
    expect(page.lesson).toMatchObject({ id: "l1", title: "Normaliseren" });
    expect(page.lesson.methods?.map((m) => m.methodId)).toEqual(["retrieval-quiz", "exit-ticket"]);
    expect(page.limit).toBe(90);
  });

  it("give the presenter screen the same lesson", async () => {
    const page = await load(screen, "l1");
    expect(page.lesson.title).toBe("Normaliseren");
    expect(page).not.toHaveProperty("last");
  });

  it.each([
    ["an unknown lesson", "nope"],
    ["a lesson without methods", "l2"],
    ["an assignment", "o1"],
  ])("are not found for %s", async (_, lessonId) => {
    expect(await status(load(teach, lessonId))).toBe(404);
    expect(await status(load(screen, lessonId))).toBe(404);
  });

  it("are not found for someone else's course", async () => {
    await signInAs({ id: "lm-b" });
    expect(await status(load(teach, "l1"))).toBe(404);
    expect(await status(load(screen, "l1"))).toBe(404);
  });
});

const save = (look: unknown, lessonId = "l1", id = courseId) =>
  teach.action({
    request: signedRequest(`http://localhost/courses/${id}/lessons/${lessonId}/teach`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ intent: "save-run", look: JSON.stringify(look) }).toString(),
    }),
    params: { id, lessonId },
  } as never);

const look = {
  phases: [{ methodId: "retrieval-quiz", plan: 10, used: 14 }],
  minutes: 14,
  notes: ["Vraag 3 opnieuw uitleggen"],
  statements: [{ text: "Een sleutel is uniek.", first: "red", again: "red" }],
};

describe("keeping a lesson as it was given", () => {
  it("keeps it with the lesson, and the next time shows it", async () => {
    expect((await load(teach, "l1")).last).toBeNull();
    expect(await save(look)).toEqual({ ok: true, intent: "save-run" });
    const page = await load(teach, "l1");
    expect(page.last?.look.notes).toEqual(["Vraag 3 opnieuw uitleggen"]);
    expect(typeof page.last?.at).toBe("string");
  });

  it("refuses a look that does not parse", async () => {
    expect(await save({ ...look, notes: ["x".repeat(400)] })).toEqual({
      ok: false,
      intent: "save-run",
    });
    expect(await save("nope")).toMatchObject({ ok: false });
  });

  it("is not for someone else's course, and not theirs to read", async () => {
    await signInAs({ id: "lm-b" });
    expect(await status(save(look))).toBe(404);
  });
});

const prepare = (phases: unknown, lessonId = "l1", id = courseId) =>
  teach.action({
    request: signedRequest(`http://localhost/courses/${id}/lessons/${lessonId}/teach`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        intent: "save-prompts",
        prompts: JSON.stringify(phases),
      }).toString(),
    }),
    params: { id, lessonId },
  } as never);

describe("statements prepared with the lesson", () => {
  const phases = [
    { methodId: "retrieval-quiz", prompts: [{ text: "Klopt dit?", choices: ["Ja", "Nee"] }] },
    { methodId: "exit-ticket", prompts: [] },
  ];

  it("are kept with the lesson, so every time and every group starts with them", async () => {
    expect(await prepare(phases)).toEqual({ ok: true, intent: "save-prompts" });
    const page = await load(teach, "l1");
    expect(page.lesson.methods?.[0]).toMatchObject({
      methodId: "retrieval-quiz",
      minutes: 10,
      prompts: [{ text: "Klopt dit?", choices: ["Ja", "Nee"] }],
    });
    expect(page.lesson.methods?.[1]).not.toHaveProperty("prompts");
    const course = await courses.getCourse("lm-a", courseId);
    expect(course?.data.activities[0]?.methods?.[0]?.prompts).toHaveLength(1);
  });

  it("do not go to the presenter screen with the lesson", async () => {
    await prepare(phases);
    const page = await load(screen, "l1");
    expect(page.lesson.methods?.[0]).not.toHaveProperty("prompts");
  });

  it("are refused when they do not fit the lesson's methods or do not parse", async () => {
    const refused = { ok: false, intent: "save-prompts" };
    expect(await prepare([{ methodId: "retrieval-quiz", prompts: [] }])).toEqual(refused);
    expect(
      await prepare([
        { methodId: "retrieval-quiz", prompts: [{ text: "x".repeat(301) }] },
        { methodId: "exit-ticket", prompts: [] },
      ]),
    ).toEqual(refused);
    expect(await prepare("nope")).toEqual(refused);
  });

  it("are not for someone else's course", async () => {
    await signInAs({ id: "lm-b" });
    expect(await status(prepare(phases))).toBe(404);
  });
});

const keep = (methodId: string, prompt: unknown, lessonId = "l1", id = courseId) =>
  teach.action({
    request: signedRequest(`http://localhost/courses/${id}/lessons/${lessonId}/teach`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        intent: "keep-prompt",
        methodId,
        prompt: JSON.stringify(prompt),
      }).toString(),
    }),
    params: { id, lessonId },
  } as never);

describe("a statement kept with the lesson during the lesson", () => {
  it("is added to its method, after what was prepared", async () => {
    await prepare([
      { methodId: "retrieval-quiz", prompts: [{ text: "Vooraf" }] },
      { methodId: "exit-ticket", prompts: [] },
    ]);
    expect(await keep("retrieval-quiz", { text: "Tijdens de les" })).toEqual({
      ok: true,
      intent: "keep-prompt",
    });
    const page = await load(teach, "l1");
    expect(page.lesson.methods?.[0]?.prompts?.map((p) => p.text)).toEqual([
      "Vooraf",
      "Tijdens de les",
    ]);
  });

  it("is refused for a method the lesson does not have, or when it does not parse", async () => {
    const refused = { ok: false, intent: "keep-prompt" };
    expect(await keep("lecture", { text: "x" })).toEqual(refused);
    expect(await keep("exit-ticket", { text: "" })).toEqual(refused);
    expect(await keep("exit-ticket", "nope")).toEqual(refused);
  });

  it("is not for someone else's course", async () => {
    await signInAs({ id: "lm-b" });
    expect(await status(keep("exit-ticket", { text: "x" }))).toBe(404);
  });
});
