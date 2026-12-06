import { describe, expect, it } from "vitest";
import { applyMethodEdit, methodsBrief, parseMethodEdit } from "~/lib/courses/lessonMethods";
import type { CourseData } from "~/lib/courses/types";

const course = (methods?: CourseData["activities"][number]["methods"]): CourseData => ({
  outcomes: [],
  activities: [
    {
      id: "a1",
      title: "Normaliseren",
      kind: "lesson",
      outcomeIds: [],
      ...(methods ? { methods } : {}),
    },
    { id: "a2", title: "Opdracht", kind: "assignment", outcomeIds: [] },
  ],
  assessments: [],
});
const form = (fields: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
};
const add = (extra: Record<string, string> = {}) =>
  parseMethodEdit(form({ intent: "add-method", id: "a1", method: "retrieval-quiz", ...extra }));

describe("a teacher adds or removes a method of a lesson", () => {
  it("adds a catalogue method at the end, with its strategies and the minutes typed", () => {
    const edit = add({ minutes: "10" });
    const r = applyMethodEdit(course([{ methodId: "lecture" }]), edit!);
    if (!r.ok) throw new Error(r.error);
    expect(r.data.activities[0]?.methods).toEqual([
      { methodId: "lecture" },
      { methodId: "retrieval-quiz", minutes: 10, strategies: ["retrieval"] },
    ]);
  });

  it("refuses a method outside the catalogue, a wrong number and an unknown intent", () => {
    expect(add({ method: "hypnose" })).toBeNull();
    expect(add({ minutes: "tien" })).toBeNull();
    expect(parseMethodEdit(form({ intent: "update-activity", id: "a1" }))).toBeNull();
  });

  it("refuses an assignment, a method the lesson has, and a full lesson", () => {
    expect(applyMethodEdit(course(), { ...add()!, activityId: "a2" })).toEqual({
      ok: false,
      error: "invalid",
    });
    expect(applyMethodEdit(course([{ methodId: "retrieval-quiz" }]), add()!)).toEqual({
      ok: false,
      error: "duplicate",
    });
    const full = [
      "lecture",
      "demonstration",
      "guided-practice",
      "independent-practice",
      "paired-practice",
      "stations",
      "error-analysis",
      "exit-ticket",
    ].map((methodId) => ({ methodId }));
    expect(applyMethodEdit(course(full), add()!)).toEqual({ ok: false, error: "full" });
  });

  it("removes a method from the lesson; the last one leaves no empty list", () => {
    const remove = parseMethodEdit(form({ intent: "remove-method", id: "a1", method: "lecture" }));
    const two = applyMethodEdit(
      course([{ methodId: "lecture" }, { methodId: "exit-ticket" }]),
      remove!,
    );
    expect(two.ok && two.data.activities[0]?.methods).toEqual([{ methodId: "exit-ticket" }]);
    const one = applyMethodEdit(course([{ methodId: "lecture" }]), remove!);
    expect(one.ok && "methods" in one.data.activities[0]!).toBe(false);
  });
});

// Ontwerpen vanuit werkvormen: Les voorbereiden starts from the methods on the card.
describe("the methods of a lesson as Les voorbereiden reads them", () => {
  const methods = [
    { methodId: "role-play", minutes: 20, note: "Een klantgesprek oefenen." },
    { methodId: "exit-ticket" },
  ];

  it("names each method in order, with its minutes and what it is about", () => {
    expect(methodsBrief(methods, "nl")).toBe(
      [
        "Werkvormen die al in deze les staan, in deze volgorde:",
        "- Rollenspel (20 min): Een klantgesprek oefenen.",
        "- Exit ticket / éénminuutbriefje",
      ].join("\n"),
    );
    expect(methodsBrief(methods, "en")).toBe(
      [
        "Methods already in this lesson, in this order:",
        "- Role play (20 min): Een klantgesprek oefenen.",
        "- Exit ticket / one-minute paper",
      ].join("\n"),
    );
  });

  it("is empty for a lesson without methods", () => {
    expect(methodsBrief(undefined, "nl")).toBe("");
    expect(methodsBrief([], "en")).toBe("");
  });
});
