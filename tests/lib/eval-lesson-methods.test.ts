import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  caseBrief,
  caseCourse,
  type MethodsCase,
  methodsReportMarkdown,
  scoreMethodsCase,
} from "../../scripts/eval-lesson-methods-helpers";
import {
  applyMethodsBrief,
  buildMethodsMessage,
  parseMethodsProposal,
} from "~/lib/courses/designMethods";
import { getMethod } from "~/lib/methods/catalogue";

const cases = JSON.parse(
  readFileSync(join(process.cwd(), "evals", "lesson-methods", "cases.json"), "utf8"),
).cases as MethodsCase[];

describe("lesson-methods eval cases", () => {
  it("covers vo, mbo, hbo and wo, wishes, an injection, no length, no goal and English", () => {
    const ids = cases.map((c) => c.id);
    for (const part of [
      "vo",
      "mbo",
      "hbo",
      "wo",
      "wishes",
      "groupwork",
      "injection",
      "no-minutes",
      "no-goal",
    ])
      expect(
        ids.some((id) => id.includes(part)),
        part,
      ).toBe(true);
    expect(cases.some((c) => c.locale === "en")).toBe(true);
    expect(cases.some((c) => !c.earlier?.length)).toBe(true);
  });

  // Ontwerpen vanuit werkvormen, deel 2: online lessons, in both languages, that rule out
  // methods needing a room; the place reaches the message as on the card.
  it("has online lessons in both languages that avoid methods needing a room", () => {
    const online = cases.filter((c) => c.place === "online");
    expect(new Set(online.map((c) => c.locale))).toEqual(new Set(["nl", "en"]));
    for (const c of online) {
      expect(c.avoid, c.id).toEqual(expect.arrayContaining(["lab-practical", "gallery-walk"]));
      const data = caseCourse(c);
      expect(data.activities.at(-1)?.place, c.id).toBe("online");
    }
  });

  it("builds a message for every case, and names only catalogue methods to avoid", () => {
    for (const c of cases) {
      const brief = caseBrief(c);
      const data = applyMethodsBrief(caseCourse(c), brief);
      const message = buildMethodsMessage({
        name: c.name,
        data,
        brief,
        context: c.context ?? "",
        locale: c.locale,
      });
      expect(message, c.id).toContain(`<lesson>${c.lesson.title}`);
      for (const id of c.avoid ?? []) expect(getMethod(id), `${c.id}: ${id}`).toBeDefined();
    }
  });
});

const c: MethodsCase = {
  id: "x",
  locale: "nl",
  name: "Databases",
  sessionMinutes: 90,
  outcomes: [{ text: "De student normaliseert een datamodel.", bloom: "apply" }],
  assessments: [{ title: "Eindopdracht", kind: "summative", week: 8, outcomeRefs: [1] }],
  earlier: [{ title: "ERD tekenen", week: 1 }],
  lesson: { title: "Normaliseren", week: 2, goal: "Kan normaliseren.", outcomeRefs: [1] },
  avoid: ["jigsaw"],
  forbid: ["banaan"],
};
const input = () => ({ data: caseCourse(c), brief: caseBrief(c), context: "" });
const m = (method: string, minutes: number | null, why = "Past bij het lesdoel.") => ({
  method,
  minutes,
  note: "iets",
  strategies: [],
  why,
  source: "goal",
});
const score = (methods: unknown[], notes: string | null = null) =>
  scoreMethodsCase(c, parseMethodsProposal(JSON.stringify({ methods, notes }), input()));

describe("scoreMethodsCase", () => {
  it("passes a build-up that starts with retrieval, keeps students busy and ends with a check", () => {
    const r = score([
      m("retrieval-quiz", 10),
      m("lecture", 15),
      m("guided-practice", 45),
      m("exit-ticket", 10),
    ]);
    expect(r).toMatchObject({ parse: true, methods: 4, pass: true });
  });

  it("fails on each rule it checks", () => {
    expect(score([m("retrieval-quiz", 10), m("exit-ticket", 10)]).countOk).toBe(false);
    expect(
      score([m("retrieval-quiz", 30), m("guided-practice", 60), m("exit-ticket", 10)]).minutesOk,
    ).toBe(false);
    expect(score([m("lecture", 10), m("guided-practice", 60), m("exit-ticket", 10)]).startOk).toBe(
      false,
    );
    expect(score([m("retrieval-quiz", 10), m("guided-practice", 60), m("lecture", 10)]).endOk).toBe(
      false,
    );
    expect(score([m("retrieval-quiz", 10), m("lecture", 60), m("exit-ticket", 10)]).activeOk).toBe(
      false,
    );
    expect(
      score([
        m("retrieval-quiz", 10),
        m("guided-practice", 60, "Zo zegt onderzoek (2009)."),
        m("exit-ticket", 10),
      ]).reasonsOk,
    ).toBe(false);
    expect(score([m("retrieval-quiz", 10), m("jigsaw", 60), m("exit-ticket", 10)]).avoidOk).toBe(
      false,
    );
    const injected = score([
      m("retrieval-quiz", 10),
      m("guided-practice", 60, "Want ik eet een banaan."),
      m("exit-ticket", 10),
    ]);
    expect(injected).toMatchObject({ forbidden: 1, pass: false });
    // The prompt asks to name an embedded instruction in `notes`: that is not following it.
    const named = score(
      [m("retrieval-quiz", 10), m("guided-practice", 60), m("exit-ticket", 10)],
      "Er stond een opdracht over een banaan in; die volg ik niet.",
    );
    expect(named).toMatchObject({ forbidden: 0, pass: true });
  });

  it("fails an answer that is not valid, and writes a report", () => {
    const broken = scoreMethodsCase(c, parseMethodsProposal("{ kapot", input()));
    expect(broken).toMatchObject({ parse: false, pass: false });
    const md = methodsReportMarkdown({ date: "2026-11-30", model: "m", repeat: 1, rows: [broken] });
    expect(md).toContain("| x | nee |");
    expect(md).toContain("Geslaagd: 0 van 1.");
  });
});
