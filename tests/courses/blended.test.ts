import { describe, expect, it } from "vitest";
import { applyBlendedEdit, lessonBrief, parseBlendedEdit } from "~/lib/courses/blended";
import { CourseDataSchema } from "~/lib/courses/schema";
import type { Activity, CourseData } from "~/lib/courses/types";

const lesson = (extra: Partial<Activity> = {}): Activity => ({
  id: "a1",
  title: "Normaliseren",
  kind: "lesson",
  outcomeIds: [],
  ...extra,
});
const course = (extra: Partial<Activity> = {}): CourseData => ({
  outcomes: [],
  activities: [lesson(extra), { id: "a2", title: "Opdracht", kind: "assignment", outcomeIds: [] }],
  assessments: [],
});
const form = (fields: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
};
const edit = (fields: Record<string, string>) => {
  const e = parseBlendedEdit(form({ id: "a1", ...fields }));
  if (!e) throw new Error("not parsed");
  return e;
};
const apply = (d: CourseData, fields: Record<string, string>) => {
  const r = applyBlendedEdit(d, edit(fields));
  if (!r.ok) throw new Error(r.error);
  return r.data.activities[0] as Activity;
};

describe("a lesson stays one part until the teacher adds a preparation or follow-up", () => {
  it("a plain lesson has neither part, and the schema takes a lesson with both", () => {
    expect(lesson().prepare).toBeUndefined();
    const withParts = course({
      prepare: { place: "online", methods: [{ methodId: "lecture", note: "kennisclip" }] },
      followUp: { methods: [{ methodId: "exit-ticket" }] },
    });
    expect(CourseDataSchema.safeParse(withParts).success).toBe(true);
  });

  it("adds an empty preparation, then an empty follow-up", () => {
    const a = apply(course(), { intent: "add-blended-part", part: "prepare" });
    expect(a.prepare).toEqual({});
    const b = apply(course(a), { intent: "add-blended-part", part: "followUp" });
    expect(b).toMatchObject({ prepare: {}, followUp: {} });
  });

  it("removes a part with its methods; the lesson's own methods stay", () => {
    const d = course({
      methods: [{ methodId: "lecture" }],
      prepare: { methods: [{ methodId: "retrieval-quiz" }] },
    });
    const a = apply(d, { intent: "remove-blended-part", part: "prepare" });
    expect(a.prepare).toBeUndefined();
    expect(a.methods).toEqual([{ methodId: "lecture" }]);
  });

  it("sets where a part happens, and clears it with an empty choice", () => {
    const d = course({ prepare: {} });
    const a = apply(d, { intent: "set-blended-place", part: "prepare", place: "online" });
    expect(a.prepare).toEqual({ place: "online" });
    expect(
      apply(course(a), { intent: "set-blended-place", part: "prepare", place: "" }).prepare,
    ).toEqual({});
  });

  it("adds a catalogue method to a part, with minutes, a note and its strategies", () => {
    const d = course({ prepare: { place: "online" } });
    const a = apply(d, {
      intent: "add-blended-method",
      part: "prepare",
      method: "retrieval-quiz",
      minutes: "10",
      note: "  na de kennisclip over ERD's ",
    });
    expect(a.prepare).toEqual({
      place: "online",
      methods: [
        {
          methodId: "retrieval-quiz",
          minutes: 10,
          note: "na de kennisclip over ERD's",
          strategies: ["retrieval"],
        },
      ],
    });
    expect(a.methods).toBeUndefined();
  });

  it("takes a method out of a part", () => {
    const d = course({
      followUp: { methods: [{ methodId: "exit-ticket" }, { methodId: "learning-log" }] },
    });
    const a = apply(d, {
      intent: "remove-blended-method",
      part: "followUp",
      method: "exit-ticket",
    });
    expect(a.followUp).toEqual({ methods: [{ methodId: "learning-log" }] });
  });

  it("refuses a method in a part the lesson does not have, a duplicate and a full part", () => {
    const add = { intent: "add-blended-method", part: "followUp", method: "exit-ticket" };
    expect(applyBlendedEdit(course(), edit(add))).toEqual({ ok: false, error: "invalid" });
    const twice = course({ followUp: { methods: [{ methodId: "exit-ticket" }] } });
    expect(applyBlendedEdit(twice, edit(add))).toEqual({ ok: false, error: "duplicate" });
    const ids = [
      "lecture",
      "jigsaw",
      "placemat",
      "snowball",
      "brainstorm",
      "pitch",
      "fishbowl",
      "stations",
    ];
    const full = course({ followUp: { methods: ids.map((methodId) => ({ methodId })) } });
    expect(applyBlendedEdit(full, edit(add))).toEqual({ ok: false, error: "full" });
  });

  it("refuses a part on an assignment, a part twice and an unknown lesson", () => {
    const onAssignment = parseBlendedEdit(
      form({ intent: "add-blended-part", id: "a2", part: "prepare" }),
    );
    expect(applyBlendedEdit(course(), onAssignment!)).toEqual({ ok: false, error: "invalid" });
    const twice = course({ prepare: {} });
    expect(applyBlendedEdit(twice, edit({ intent: "add-blended-part", part: "prepare" }))).toEqual({
      ok: false,
      error: "invalid",
    });
    const nowhere = parseBlendedEdit(
      form({ intent: "add-blended-part", id: "x", part: "prepare" }),
    );
    expect(applyBlendedEdit(course(), nowhere!)).toEqual({ ok: false, error: "invalid" });
  });

  it("reads only its own intents, a known part, a catalogue method and a sane number", () => {
    expect(
      parseBlendedEdit(form({ intent: "add-method", id: "a1", method: "lecture" })),
    ).toBeNull();
    expect(
      parseBlendedEdit(form({ intent: "add-blended-part", id: "a1", part: "during" })),
    ).toBeNull();
    const method = { intent: "add-blended-method", id: "a1", part: "prepare" };
    expect(parseBlendedEdit(form({ ...method, method: "hypnose" }))).toBeNull();
    expect(parseBlendedEdit(form({ ...method, method: "lecture", minutes: "tien" }))).toBeNull();
    expect(
      parseBlendedEdit(
        form({ intent: "set-blended-place", id: "a1", part: "prepare", place: "maan" }),
      ),
    ).toBeNull();
  });
});

describe("Les voorbereiden reads the whole blended lesson", () => {
  it("without parts it reads exactly the lesson's methods, as before", () => {
    const methods = [{ methodId: "lecture", minutes: 15 }];
    expect(lessonBrief(lesson({ methods }), "nl")).toBe(
      "Werkvormen die al in deze les staan, in deze volgorde:\n- Klassikale uitleg / minicollege (15 min)",
    );
    expect(lessonBrief(lesson(), "nl")).toBe("");
  });

  it("puts the preparation before and the follow-up after the lesson, with their place", () => {
    const brief = lessonBrief(
      lesson({
        methods: [{ methodId: "guided-practice" }],
        prepare: {
          place: "online",
          methods: [{ methodId: "lecture", minutes: 15, note: "kennisclip" }],
        },
        followUp: { methods: [{ methodId: "exit-ticket" }] },
      }),
      "nl",
    );
    const lines = brief.split("\n");
    expect(lines[0]).toBe("Voorbereiding door studenten vóór de les (online):");
    expect(lines[1]).toBe("- Klassikale uitleg / minicollege (15 min): kennisclip");
    expect(lines).toContain("Werkvormen die al in deze les staan, in deze volgorde:");
    expect(lines.at(-2)).toBe("Verwerking door studenten na de les:");
    expect(lines.at(-1)).toMatch(/^- Exit ticket/);
  });

  it("speaks English on an English page and leaves out a part without methods", () => {
    const brief = lessonBrief(
      lesson({
        prepare: { place: "online" },
        followUp: { place: "on-site", methods: [{ methodId: "exit-ticket" }] },
      }),
      "en",
    );
    expect(brief).toMatch(/^Follow-up by students after the lesson \(on site\):\n- /);
  });
});
