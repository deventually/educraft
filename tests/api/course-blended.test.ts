import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { signInAs, signedRequest } from "../helpers/session";
import type { CourseData } from "~/lib/courses/types";

process.env.DATABASE_URL = "file::memory:";

let courses: typeof import("~/server/repositories/courses.server");
let detail: typeof import("~/routes/courses.$id");
let teach: typeof import("~/routes/courses.$id.lessons.$lessonId.teach");
let courseId = "";

const data: CourseData = {
  outcomes: [],
  activities: [
    {
      id: "l1",
      title: "Normaliseren",
      kind: "lesson",
      outcomeIds: [],
      methods: [{ methodId: "guided-practice", minutes: 30 }],
    },
  ],
  assessments: [],
};

beforeAll(async () => {
  courses = await import("~/server/repositories/courses.server");
  detail = await import("~/routes/courses.$id");
  teach = await import("~/routes/courses.$id.lessons.$lessonId.teach");
  await signInAs({ id: "bl-b" });
  await signInAs({ id: "bl-a" });
  courseId = (await courses.createCourse("bl-a", { name: "Databases", data })).id;
});

beforeEach(async () => {
  await signInAs({ id: "bl-a" });
});

function post(fields: Record<string, string>, id = courseId) {
  const request = signedRequest(`http://localhost/courses/${id}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: "lang=nl" },
    body: new URLSearchParams({ id: "l1", ...fields }).toString(),
  });
  return detail.action({ request, params: { id } } as never) as Promise<Record<string, unknown>>;
}

const lesson = async () =>
  (await courses.getCourse("bl-a", courseId))?.data.activities.find((a) => a.id === "l1");

describe("a teacher makes a lesson blended on the course page", () => {
  it("adds a preparation with a method online, and says so", async () => {
    const added = await post({ intent: "add-blended-part", part: "prepare" });
    expect(added).toMatchObject({ ok: true, intent: "add-blended-part" });
    expect(added.message).toBe("Voorbereiding toegevoegd.");
    await post({ intent: "set-blended-place", part: "prepare", place: "online" });
    await post({
      intent: "add-blended-method",
      part: "prepare",
      method: "lecture",
      minutes: "15",
      note: "kennisclip",
    });
    expect((await lesson())?.prepare).toEqual({
      place: "online",
      methods: [{ methodId: "lecture", minutes: 15, note: "kennisclip" }],
    });
    expect((await lesson())?.methods).toEqual([{ methodId: "guided-practice", minutes: 30 }]);
  });

  it("refuses a method in a follow-up the lesson does not have, with a message", async () => {
    const r = await post({ intent: "add-blended-method", part: "followUp", method: "exit-ticket" });
    expect(r).toMatchObject({ ok: false, intent: "add-blended-method" });
    expect(typeof r.error).toBe("string");
  });

  it("does not let another teacher change the lesson", async () => {
    await signInAs({ id: "bl-b" });
    const refused = await post({ intent: "add-blended-part", part: "followUp" }).then(
      () => 200,
      (e) => (e instanceof Response ? e.status : -1),
    );
    expect(refused).toBe(404);
  });

  it("shows lesson mode what students did before and do after the lesson", async () => {
    await post({ intent: "add-blended-part", part: "followUp" });
    await post({ intent: "add-blended-method", part: "followUp", method: "exit-ticket" });
    const page = await teach.loader({
      request: signedRequest(`http://localhost/courses/${courseId}/lessons/l1/teach`),
      params: { id: courseId, lessonId: "l1" },
    } as never);
    expect(page.lesson.prepare?.methods?.[0]?.methodId).toBe("lecture");
    expect(page.lesson.followUp?.methods?.[0]?.methodId).toBe("exit-ticket");
  });

  it("takes the preparation out again", async () => {
    const r = await post({ intent: "remove-blended-part", part: "prepare" });
    expect(r.message).toBe("Voorbereiding weggehaald.");
    expect((await lesson())?.prepare).toBeUndefined();
  });
});
