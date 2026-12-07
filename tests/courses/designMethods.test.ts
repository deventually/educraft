import { describe, expect, it } from "vitest";
import {
  applyMethods,
  applyMethodsBrief,
  buildMethodsMessage,
  canProposeMethods,
  parseMethodsBrief,
  parseMethodsProposal,
  parseMethodsSelection,
} from "~/lib/courses/designMethods";
import { CourseDataSchema, emptyCourseData } from "~/lib/courses/schema";
import type { CourseData } from "~/lib/courses/types";

const course = (extra: Partial<CourseData> = {}): CourseData => ({
  ...emptyCourseData(),
  schedule: { weeks: 3, sessionMinutes: 90 },
  outcomes: [
    { id: "lo-1", text: "De student ontwerpt een genormaliseerd datamodel.", bloom: "create" },
    { id: "lo-2", text: "De student bevraagt een database met SQL.", bloom: "apply" },
  ],
  activities: [
    { id: "a-1", title: "ERD tekenen", week: 1, kind: "lesson", outcomeIds: ["lo-1"] },
    {
      id: "a-2",
      title: "Normaliseren",
      week: 2,
      kind: "lesson",
      goal: "De student normaliseert een datamodel tot de derde normaalvorm.",
      outcomeIds: ["lo-1"],
    },
    { id: "a-3", title: "Eigen model verbeteren", week: 2, kind: "assignment", outcomeIds: [] },
  ],
  assessments: [
    {
      id: "t-1",
      title: "Eindopdracht",
      kind: "summative",
      week: 3,
      coverage: [{ outcomeId: "lo-1" }],
    },
    {
      id: "t-2",
      title: "SQL-toets",
      kind: "summative",
      week: 3,
      coverage: [{ outcomeId: "lo-2" }],
    },
  ],
  ...extra,
});

const form = (fields: [string, string][]) => {
  const fd = new FormData();
  for (const [k, v] of fields) fd.append(k, v);
  return fd;
};

const answer = (methods: object[], notes: string | null = null) =>
  JSON.stringify({ methods, notes });

const QUIZ = {
  method: "retrieval-quiz",
  minutes: 10,
  note: "Ophaalquiz over de ERD's van week 1",
  strategies: ["retrieval", "spaced"],
  why: "Studenten halen eerst op wat ze vorige week leerden.",
  source: "strategy",
};

describe("canProposeMethods", () => {
  it("is for a lesson of this course, not for an assignment or another id", () => {
    expect(canProposeMethods(course(), "a-2")).toBe(true);
    expect(canProposeMethods(course(), "a-3")).toBe(false);
    expect(canProposeMethods(course(), "nope")).toBe(false);
  });
});

describe("parseMethodsBrief", () => {
  it("reads the lesson, the wishes and the minutes", () => {
    expect(
      parseMethodsBrief(
        form([
          ["id", "a-2"],
          ["wishes", " Meer samenwerken "],
          ["minutes", "100"],
        ]),
      ),
    ).toEqual({ activityId: "a-2", wishes: "Meer samenwerken", minutes: 100 });
    expect(parseMethodsBrief(form([["id", "a-2"]]))).toEqual({ activityId: "a-2" });
  });

  it("refuses a missing lesson, too long wishes and minutes outside a lesson", () => {
    expect(parseMethodsBrief(form([]))).toBeNull();
    expect(
      parseMethodsBrief(
        form([
          ["id", "a-2"],
          ["wishes", "x".repeat(501)],
        ]),
      ),
    ).toBeNull();
    expect(
      parseMethodsBrief(
        form([
          ["id", "a-2"],
          ["minutes", "5"],
        ]),
      ),
    ).toBeNull();
  });

  it("keeps the minutes in the schedule only where it has none", () => {
    const brief = { activityId: "a-2", minutes: 50 };
    expect(applyMethodsBrief(course(), brief).schedule?.sessionMinutes).toBe(90);
    const none = course({ schedule: { weeks: 3 } });
    expect(applyMethodsBrief(none, brief).schedule).toEqual({ weeks: 3, sessionMinutes: 50 });
    expect(applyMethodsBrief(none, { activityId: "a-2" })).toBe(none);
  });
});

describe("buildMethodsMessage", () => {
  const message = (extra: Partial<Parameters<typeof buildMethodsMessage>[0]> = {}) =>
    buildMethodsMessage({
      name: "Databases 1",
      data: course(),
      brief: { activityId: "a-2" },
      context: "",
      locale: "nl",
      ...extra,
    });

  it("gives the lesson, its goal, its outcomes, the test of those outcomes and the time", () => {
    const m = message();
    expect(m).toContain("<course>Databases 1</course>");
    expect(m).toContain("<lesson>Normaliseren (week 2)</lesson>");
    expect(m).toContain("derde normaalvorm");
    expect(m).toContain("1. De student ontwerpt een genormaliseerd datamodel. [create]");
    // Only the outcomes this lesson serves, and only the tests of those.
    expect(m).not.toContain("SQL");
    expect(m).toContain("- Eindopdracht [summative, week 3]: 1");
    expect(m).toContain("<minutes>90</minutes>");
  });

  it("names the lessons of earlier weeks, so a quiz can reach back", () => {
    const m = message();
    expect(m).toMatch(/<earlier>\n- ERD tekenen \(week 1\)\n<\/earlier>/);
  });

  it("lists the whole catalogue by id, in the language of the answer, with the strategies", () => {
    const nl = message();
    expect(nl).toContain("- retrieval-quiz: Ophaalquiz.");
    expect(nl).toContain("[retrieval]");
    expect(nl.match(/^- [a-z-]+: /gm)).toHaveLength(50 + 6);
    expect(nl).toContain("- retrieval: Ophalen uit het geheugen");
    expect(message({ locale: "en" })).toContain("- retrieval-quiz: Retrieval quiz.");
  });

  it("adds the wishes and the context as data, and the typed minutes without a schedule", () => {
    const m = message({
      data: course({ schedule: {} }),
      brief: { activityId: "a-2", wishes: "Meer samenwerken", minutes: 50 },
      context: "hbo, jaar 1",
    });
    expect(m).toContain("<wishes>\nMeer samenwerken\n</wishes>");
    expect(m).toContain("<context>\nhbo, jaar 1\n</context>");
    expect(m).toContain("<minutes>50</minutes>");
    expect(message({ data: course({ schedule: {} }) })).not.toContain("<minutes>");
  });

  // Ontwerpen vanuit werkvormen, deel 2: an online lesson gets methods that work online.
  it("says where the lesson takes place, when the card says so", () => {
    const placed = (place: "on-site" | "online") => {
      const d = course();
      return {
        ...d,
        activities: d.activities.map((a) => (a.id === "a-2" ? { ...a, place } : a)),
      };
    };
    expect(message({ data: placed("online") })).toContain("<place>online</place>");
    expect(message({ data: placed("on-site") })).toContain("<place>on-site</place>");
    expect(message()).not.toContain("<place>");
  });
});

describe("parseMethodsProposal", () => {
  const parse = (raw: string, extra: Partial<Parameters<typeof parseMethodsProposal>[1]> = {}) =>
    parseMethodsProposal(raw, {
      data: course(),
      brief: { activityId: "a-2" },
      context: "",
      ...extra,
    });

  it("keeps methods from the catalogue, in the model's order, with minutes and a note", () => {
    const r = parse(
      answer([
        QUIZ,
        { method: "lecture", minutes: 25, note: null, strategies: [], why: null, source: null },
      ]),
    );
    if (!r.ok) throw new Error(r.error);
    expect(r.proposal.activityId).toBe("a-2");
    expect(r.proposal.lessonMinutes).toBe(90);
    expect(r.proposal.methods).toEqual([
      {
        key: "m1",
        methodId: "retrieval-quiz",
        minutes: 10,
        note: "Ophaalquiz over de ERD's van week 1",
        strategies: ["retrieval", "spaced"],
        why: "Studenten halen eerst op wat ze vorige week leerden.",
        source: "strategy",
      },
      { key: "m2", methodId: "lecture", minutes: 25, strategies: [] },
    ]);
    expect(r.proposal.totalMinutes).toBe(35);
    expect(r.proposal.overBy).toBe(0);
    expect(r.clipped).toBe(false);
  });

  it("drops a method that is not in the catalogue, and a second copy of the same one", () => {
    const r = parse(
      answer([
        { method: "silent-disco", minutes: 20 },
        QUIZ,
        { ...QUIZ, minutes: 5 },
        { method: 12 },
      ]),
    );
    if (!r.ok) throw new Error(r.error);
    expect(r.proposal.methods.map((m) => m.methodId)).toEqual(["retrieval-quiz"]);
    expect(r.proposal.methods[0]?.minutes).toBe(10);
    expect(r.clipped).toBe(true);
  });

  it("takes the strategies from the catalogue: the model can only add spacing and interleaving", () => {
    const r = parse(
      answer([
        { method: "retrieval-quiz", strategies: ["dual-coding", "interleaving", "made-up"] },
        { method: "concept-map", strategies: null },
        { method: "lecture", strategies: ["elaboration"] },
      ]),
    );
    if (!r.ok) throw new Error(r.error);
    expect(r.proposal.methods.map((m) => m.strategies)).toEqual([
      ["retrieval", "interleaving"],
      ["dual-coding", "elaboration"],
      [],
    ]);
  });

  it("keeps whole minutes within a lesson and says by how much the lesson runs over", () => {
    const r = parse(
      answer([
        { method: "lecture", minutes: 60 },
        { method: "guided-practice", minutes: 45.5 },
        { method: "exit-ticket", minutes: -5 },
        { method: "pitch", minutes: 9999 },
        { method: "peer-feedback", minutes: 40 },
      ]),
    );
    if (!r.ok) throw new Error(r.error);
    expect(r.proposal.methods.map((m) => m.minutes)).toEqual([
      60,
      undefined,
      undefined,
      undefined,
      40,
    ]);
    expect(r.proposal.totalMinutes).toBe(100);
    expect(r.proposal.overBy).toBe(10);
  });

  it("names a source only from the fixed list, and only when the lesson has it", () => {
    const sources = (extra: Parameters<typeof parse>[1], ...given: (string | null)[]) => {
      const methods = [
        "lecture",
        "role-play",
        "pitch",
        "mind-map",
        "exit-ticket",
        "retrieval-quiz",
      ];
      const r = parse(
        answer(given.map((source, i) => ({ method: methods[i], why: "Omdat het past.", source }))),
        extra,
      );
      if (!r.ok) throw new Error(r.error);
      return r.proposal.methods.map((m) => m.source);
    };
    // A goal, an outcome and a test of that outcome: this lesson has all three.
    expect(sources({}, "goal", "outcome", "assessment")).toEqual(["goal", "outcome", "assessment"]);
    // Nothing typed and no context: those sources cannot be true.
    expect(sources({}, "wishes", "context", "Hattie (2009)")).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
    expect(
      sources(
        { brief: { activityId: "a-2", wishes: "Kort" }, context: "hbo" },
        "wishes",
        "context",
      ),
    ).toEqual(["wishes", "context"]);
    // A strategy is a source only for a method that has one.
    expect(sources({}, "strategy", null, null, "strategy")).toEqual([
      undefined,
      undefined,
      undefined,
      "strategy",
    ]);
    // A lesson without a goal, outcomes or a test of them.
    expect(
      sources({ brief: { activityId: "a-1b" }, data: bare() }, "goal", "outcome", "assessment"),
    ).toEqual([undefined, undefined, undefined]);
  });

  it("drops a reason that cites research, an author or a link: no made-up sources", () => {
    const why = (text: string) => {
      const r = parse(answer([{ method: "lecture", why: text, source: "goal" }]));
      if (!r.ok) throw new Error(r.error);
      return r.proposal.methods[0];
    };
    for (const text of [
      "Volgens Hattie (2009) werkt dit het best.",
      "Onderzoek van Roediger en Karpicke, 2006 laat dit zien.",
      "Zie https://example.org/retrieval voor de bron.",
      "Smith et al. vonden een groot effect.",
    ]) {
      expect(why(text)?.why, text).toBeUndefined();
      expect(why(text)?.source, text).toBeUndefined();
    }
    expect(why("In 90 minuten past één ronde uitleg van 20 minuten.")?.why).toMatch(/90 minuten/);
  });

  it("clips a long proposal, a long note and long notes", () => {
    const many = [
      "lecture",
      "demonstration",
      "guided-practice",
      "paired-practice",
      "stations",
      "error-analysis",
      "brainstorm",
      "pitch",
      "mind-map",
      "exit-ticket",
    ];
    const r = parse(
      answer(
        many.map((method) => ({ method, note: "n".repeat(400) })),
        "x".repeat(3_000),
      ),
    );
    if (!r.ok) throw new Error(r.error);
    expect(r.proposal.methods).toHaveLength(8);
    expect(r.proposal.methods[0]?.note).toHaveLength(200);
    expect(r.proposal.notes?.length).toBeLessThanOrEqual(1_000);
    expect(r.clipped).toBe(true);
  });

  it("says unparseable for no JSON, and empty (with the notes) for no usable method", () => {
    expect(parse("Dat kan ik niet.")).toEqual({ ok: false, error: "unparseable" });
    expect(parse(JSON.stringify({ methods: "x" }))).toEqual({ ok: false, error: "unparseable" });
    expect(parse(answer([], "Ik heb een lesdoel nodig."))).toEqual({
      ok: false,
      error: "empty",
      notes: "Ik heb een lesdoel nodig.",
    });
    expect(parse(answer([{ method: "silent-disco" }]))).toEqual({ ok: false, error: "empty" });
  });

  it("is unparseable for a lesson that is not this course's", () => {
    expect(parse(answer([QUIZ]), { brief: { activityId: "nope" } })).toEqual({
      ok: false,
      error: "unparseable",
    });
  });
});

/** A lesson with only a title. */
function bare(): CourseData {
  return course({
    activities: [{ id: "a-1b", title: "Introductie", kind: "lesson", outcomeIds: [] }],
  });
}

describe("parseMethodsSelection", () => {
  const rows: [string, string][] = [
    ["id", "a-2"],
    ["methodKey", "m1"],
    ["m1.method", "retrieval-quiz"],
    ["m1.pick", "on"],
    ["m1.minutes", "10"],
    ["m1.note", "Over week 1"],
    ["m1.strategies", "retrieval"],
    ["m1.strategies", "spaced"],
    ["methodKey", "m2"],
    ["m2.method", "lecture"],
    ["m2.minutes", ""],
    ["m2.note", ""],
  ];

  it("reads every row, ticked or not", () => {
    expect(parseMethodsSelection(form(rows))).toEqual({
      activityId: "a-2",
      methods: [
        {
          pick: true,
          methodId: "retrieval-quiz",
          minutes: 10,
          note: "Over week 1",
          strategies: ["retrieval", "spaced"],
        },
        { pick: false, methodId: "lecture", strategies: [] },
      ],
    });
  });

  it("refuses anything off: no lesson, no rows, a bad key, a strategy that is none", () => {
    expect(parseMethodsSelection(form(rows.slice(1)))).toBeNull();
    expect(parseMethodsSelection(form([["id", "a-2"]]))).toBeNull();
    expect(
      parseMethodsSelection(
        form([
          ["id", "a-2"],
          ["methodKey", "x1"],
          ["x1.method", "lecture"],
        ]),
      ),
    ).toBeNull();
    expect(parseMethodsSelection(form([...rows, ["m2.strategies", "magic"]]))).toBeNull();
    expect(parseMethodsSelection(form([...rows, ["methodKey", "m1"]]))).toBeNull();
  });
});

describe("applyMethods", () => {
  const selection = (methods: { pick: boolean; methodId: string; minutes?: number }[]) => ({
    activityId: "a-2",
    methods: methods.map((m) => ({ strategies: [], ...m })),
  });

  it("sets the ticked methods on the lesson, in order, and leaves the rest of the course", () => {
    const d = course();
    const r = applyMethods(
      d,
      selection([
        { pick: true, methodId: "retrieval-quiz", minutes: 10 },
        { pick: false, methodId: "lecture", minutes: 25 },
        { pick: true, methodId: "error-analysis" },
      ]),
    );
    if (!r.ok) throw new Error(r.error);
    expect(r.count).toBe(2);
    expect(r.data.activities[1]?.methods).toEqual([
      { methodId: "retrieval-quiz", minutes: 10 },
      { methodId: "error-analysis" },
    ]);
    expect(r.data.activities[0]).toEqual(d.activities[0]);
    expect(d.activities[1]?.methods).toBeUndefined();
    expect(CourseDataSchema.safeParse(r.data).success).toBe(true);
  });

  it("replaces what the lesson had, and nothing ticked clears it", () => {
    const first = applyMethods(course(), selection([{ pick: true, methodId: "lecture" }]));
    if (!first.ok) throw new Error(first.error);
    const second = applyMethods(first.data, selection([{ pick: true, methodId: "pitch" }]));
    if (!second.ok) throw new Error(second.error);
    expect(second.data.activities[1]?.methods).toEqual([{ methodId: "pitch" }]);
    const none = applyMethods(second.data, selection([{ pick: false, methodId: "pitch" }]));
    if (!none.ok) throw new Error(none.error);
    expect(none.count).toBe(0);
    expect(none.data.activities[1]).not.toHaveProperty("methods");
  });

  it("refuses a method outside the catalogue, the same method twice and another lesson", () => {
    expect(applyMethods(course(), selection([{ pick: true, methodId: "silent-disco" }]))).toEqual({
      ok: false,
      error: "invalid",
    });
    expect(
      applyMethods(
        course(),
        selection([
          { pick: true, methodId: "pitch" },
          { pick: true, methodId: "pitch" },
        ]),
      ).ok,
    ).toBe(false);
    expect(
      applyMethods(course(), { ...selection([{ pick: true, methodId: "pitch" }]), activityId: "x" })
        .ok,
    ).toBe(false);
    expect(
      applyMethods(course(), {
        ...selection([{ pick: true, methodId: "pitch" }]),
        activityId: "a-3",
      }).ok,
    ).toBe(false);
  });
});

describe("the methods of a lesson in the stored course", () => {
  const withMethods = (methods: unknown) =>
    CourseDataSchema.safeParse({
      ...course(),
      activities: [{ id: "a-1", title: "Les", kind: "lesson", outcomeIds: [], methods }],
    }).success;

  it("holds only catalogue methods, whole minutes and the six strategies", () => {
    expect(withMethods([{ methodId: "lecture", minutes: 20, strategies: ["spaced"] }])).toBe(true);
    expect(withMethods([{ methodId: "silent-disco" }])).toBe(false);
    expect(withMethods([{ methodId: "lecture", minutes: 0 }])).toBe(false);
    expect(withMethods([{ methodId: "lecture", minutes: 12.5 }])).toBe(false);
    expect(withMethods([{ methodId: "lecture", strategies: ["magic"] }])).toBe(false);
    expect(withMethods([{ methodId: "lecture", note: "" }])).toBe(false);
  });

  it("survives an edit of the lesson's own fields", async () => {
    const { applyCourseIntent } = await import("~/lib/courses/intents");
    const d = applyMethods(course(), {
      activityId: "a-2",
      methods: [{ pick: true, methodId: "lecture", minutes: 20, strategies: [] }],
    });
    if (!d.ok) throw new Error(d.error);
    const r = applyCourseIntent(
      d.data,
      form([
        ["intent", "update-activity"],
        ["id", "a-2"],
        ["title", "Normaliseren, deel 1"],
        ["kind", "lesson"],
      ]),
    );
    if (!r.ok) throw new Error(r.error);
    const next = r.data;
    expect(next.activities[1]?.title).toBe("Normaliseren, deel 1");
    expect(next.activities[1]?.methods).toEqual([{ methodId: "lecture", minutes: 20 }]);
  });
});
