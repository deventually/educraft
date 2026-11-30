import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Isolated in-memory SQLite before any server module loads.
process.env.DATABASE_URL = "file::memory:";

const { generate, currentUser, quota, recordUsage, featureOff } = vi.hoisted(() => ({
  generate: vi.fn(),
  currentUser: { value: { id: "teacher-m", name: "M", email: null, role: "teacher" } as never },
  quota: { ok: true },
  recordUsage: vi.fn(async () => {}),
  featureOff: new Set<string>(),
}));
vi.mock("~/lib/ai/provider", () => ({ providerForModel: () => ({ id: "fake", generate }) }));
vi.mock("~/server/auth.server", () => ({
  requireUser: vi.fn(async () => currentUser.value),
  requireRole: vi.fn(async () => currentUser.value),
}));
vi.mock("~/server/repositories/usage.server", () => ({
  checkQuota: vi.fn(async () => ({ ok: quota.ok })),
  recordUsage,
}));
vi.mock("~/server/availability.server", () => ({
  effectiveDefaultModel: vi.fn(async () => "claude-sonnet-5-5"),
  getAvailableTools: vi.fn(async () => []),
  requireFeature: vi.fn(async (_u: unknown, id: string) => {
    if (featureOff.has(id)) throw new Response("Not Found", { status: 404 });
  }),
  isFeatureOn: vi.fn(async (_u: unknown, id: string) => !featureOff.has(id)),
}));

let repo: typeof import("~/server/repositories/courses.server");
let detail: typeof import("~/routes/courses.$id");

beforeAll(async () => {
  repo = await import("~/server/repositories/courses.server");
  detail = await import("~/routes/courses.$id");
});

beforeEach(() => {
  generate.mockReset();
  recordUsage.mockClear();
  quota.ok = true;
  featureOff.clear();
});

function post(id: string, fields: [string, string][], locale = "nl") {
  const body = new URLSearchParams(fields);
  const request = new Request(`http://localhost/courses/${id}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: `lang=${locale}` },
    body: body.toString(),
  });
  return detail.action({ request, params: { id } } as never);
}

const statusOf = (p: Promise<unknown>) =>
  p.then(
    () => undefined,
    (e) => (e instanceof Response ? e.status : -1),
  );

const course = {
  outcomes: [
    { id: "lo1", text: "De student normaliseert een datamodel.", bloom: "apply" as const },
  ],
  activities: [
    { id: "a1", title: "ERD tekenen", week: 1, kind: "lesson" as const, outcomeIds: [] },
    {
      id: "a2",
      title: "Normaliseren",
      week: 2,
      kind: "lesson" as const,
      goal: "De student brengt een datamodel naar de derde normaalvorm.",
      outcomeIds: ["lo1"],
    },
    { id: "a3", title: "Opdracht datamodel", week: 2, kind: "assignment" as const, outcomeIds: [] },
  ],
  assessments: [
    {
      id: "t1",
      title: "Eindopdracht",
      kind: "summative" as const,
      coverage: [{ outcomeId: "lo1" }],
    },
  ],
};

const answer = JSON.stringify({
  methods: [
    {
      method: "retrieval-quiz",
      minutes: 10,
      note: "ophaalquiz over de ERD's van vorige week",
      strategies: ["retrieval", "spaced"],
      why: "Studenten halen de ERD's op voordat ze die normaliseren.",
      source: "strategy",
    },
    {
      method: "guided-practice",
      minutes: 50,
      note: "normaliseren van een webwinkelmodel",
      strategies: [],
      why: "Het lesdoel vraagt dat studenten zelf normaliseren.",
      source: "goal",
    },
    {
      method: "exit-ticket",
      minutes: 10,
      note: "één tabel naar de derde normaalvorm",
      strategies: ["retrieval"],
      why: "Laat zien of het lesdoel gehaald is.",
      source: "goal",
    },
  ],
  notes: null,
});

const propose = (extra: [string, string][] = []): [string, string][] => [
  ["intent", "propose-methods"],
  ["id", "a2"],
  ...extra,
];

describe("propose-methods", () => {
  it("proposes methods for one lesson and stores nothing but the lesson length typed", async () => {
    const c = await repo.createCourse("teacher-m", { name: "Databases 1", data: course });
    generate.mockResolvedValueOnce({ text: answer, usage: { output: 90 } });
    const r = await post(c.id, propose([["minutes", "90"]]));
    if (!r.ok || r.intent !== "propose-methods") throw new Error(JSON.stringify(r));
    expect(r.proposal).toMatchObject({ activityId: "a2", lessonMinutes: 90, totalMinutes: 70 });
    expect(r.proposal.methods.map((m) => m.methodId)).toEqual([
      "retrieval-quiz",
      "guided-practice",
      "exit-ticket",
    ]);
    expect(recordUsage).toHaveBeenCalledOnce();
    const call = generate.mock.calls[0]![0];
    expect(call.system).toContain("Voice & Bounds");
    const message = call.messages[0].content as string;
    expect(message).toContain("<lesson>Normaliseren (week 2)</lesson>");
    expect(message).toContain("<minutes>90</minutes>");
    expect(message).toContain("retrieval-quiz");
    const saved = (await repo.getCourse("teacher-m", c.id))?.data;
    expect(saved?.schedule?.sessionMinutes).toBe(90);
    expect(saved?.activities.find((a) => a.id === "a2")?.methods).toBeUndefined();
  });

  it("is refused without a model call for an assignment, an unknown lesson or over the quota", async () => {
    const c = await repo.createCourse("teacher-m", { name: "Geen les", data: course });
    for (const id of ["a3", "nope"])
      expect(
        await post(c.id, [
          ["intent", "propose-methods"],
          ["id", id],
        ]),
      ).toMatchObject({
        ok: false,
        intent: "propose-methods",
      });
    quota.ok = false;
    expect(await post(c.id, propose())).toMatchObject({ ok: false, intent: "propose-methods" });
    expect(generate).not.toHaveBeenCalled();
  });

  it("says what the AI needs when it proposes nothing, and retries broken JSON once", async () => {
    const c = await repo.createCourse("teacher-m", { name: "Niets", data: course });
    generate.mockResolvedValueOnce({
      text: JSON.stringify({ methods: [], notes: "Wat is het lesdoel?" }),
    });
    expect(await post(c.id, propose())).toMatchObject({
      ok: false,
      intent: "propose-methods",
      notes: "Wat is het lesdoel?",
    });
    generate.mockReset();
    generate.mockResolvedValue({ text: "{ kapot" });
    const r = await post(c.id, propose(), "en");
    expect(generate).toHaveBeenCalledTimes(2);
    if (r.ok) throw new Error("expected a failure");
    expect(r.error).toMatch(/methods/i);
  });

  it("is a 404 without the switch for proposing methods, or for a stranger's course", async () => {
    const c = await repo.createCourse("teacher-m", { name: "Uit", data: course });
    featureOff.add("lessonMethods");
    expect(await statusOf(post(c.id, propose()))).toBe(404);
    featureOff.clear();
    const theirs = await repo.createCourse("teacher-x", { name: "Van een ander", data: course });
    expect(await statusOf(post(theirs.id, propose()))).toBe(404);
    expect(generate).not.toHaveBeenCalled();
  });
});

const apply = (rows: [string, string][]): [string, string][] => [
  ["intent", "apply-methods"],
  ["id", "a2"],
  ...rows,
];

describe("apply-methods", () => {
  it("sets the ticked methods on the lesson, in order, and nothing ticked clears them", async () => {
    const c = await repo.createCourse("teacher-m", { name: "Toepassen", data: course });
    const r = await post(
      c.id,
      apply([
        ["methodKey", "m1"],
        ["m1.method", "retrieval-quiz"],
        ["m1.pick", "on"],
        ["m1.minutes", "10"],
        ["m1.note", "ophaalquiz over ERD's"],
        ["m1.strategies", "retrieval"],
        ["methodKey", "m2"],
        ["m2.method", "lecture"],
        ["m2.minutes", "30"],
      ]),
    );
    expect(r).toMatchObject({ ok: true, intent: "apply-methods", count: 1 });
    const lesson = (await repo.getCourse("teacher-m", c.id))?.data.activities.find(
      (a) => a.id === "a2",
    );
    expect(lesson?.methods).toEqual([
      {
        methodId: "retrieval-quiz",
        minutes: 10,
        note: "ophaalquiz over ERD's",
        strategies: ["retrieval"],
      },
    ]);
    await post(
      c.id,
      apply([
        ["methodKey", "m1"],
        ["m1.method", "retrieval-quiz"],
      ]),
    );
    const cleared = (await repo.getCourse("teacher-m", c.id))?.data.activities.find(
      (a) => a.id === "a2",
    );
    expect(cleared?.methods).toBeUndefined();
  });

  it("refuses a method that is not in the catalogue", async () => {
    const c = await repo.createCourse("teacher-m", { name: "Verzonnen", data: course });
    const r = await post(
      c.id,
      apply([
        ["methodKey", "m1"],
        ["m1.method", "hypnose"],
        ["m1.pick", "on"],
      ]),
    );
    expect(r).toMatchObject({ ok: false, intent: "apply-methods" });
  });
});

describe("add-method and remove-method (the teacher's own hand)", () => {
  it("adds a catalogue method to a lesson, also without the switch for AI proposals", async () => {
    featureOff.add("lessonMethods");
    const c = await repo.createCourse("teacher-m", { name: "Zelf", data: course });
    const r = await post(c.id, [
      ["intent", "add-method"],
      ["id", "a2"],
      ["method", "exit-ticket"],
      ["minutes", "5"],
    ]);
    expect(r).toMatchObject({ ok: true, intent: "add-method" });
    expect(
      await post(c.id, [
        ["intent", "add-method"],
        ["id", "a2"],
        ["method", "exit-ticket"],
      ]),
    ).toMatchObject({
      ok: false,
      intent: "add-method",
      error: expect.stringMatching(/al in de les/),
    });
    await post(c.id, [
      ["intent", "remove-method"],
      ["id", "a2"],
      ["method", "exit-ticket"],
    ]);
    const lesson = (await repo.getCourse("teacher-m", c.id))?.data.activities.find(
      (a) => a.id === "a2",
    );
    expect(lesson?.methods).toBeUndefined();
    expect(generate).not.toHaveBeenCalled();
  });
});
