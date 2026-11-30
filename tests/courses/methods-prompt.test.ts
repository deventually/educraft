import { describe, expect, it } from "vitest";
import { buildMethodsMessage, WHY_SOURCES } from "~/lib/courses/designMethods";
import { emptyCourseData } from "~/lib/courses/schema";
import { STRATEGY_IDS } from "~/lib/methods/strategies";
import { getPrompt } from "~/lib/prompts";

describe("lesson-methods@v1 prompt", () => {
  const p = getPrompt("lesson-methods@v1");

  it("is registered with both languages, Voice & Bounds and no placeholders", () => {
    for (const lang of ["nl", "en"] as const) {
      const text = p.runtime[lang];
      expect(text).toContain("Voice & Bounds");
      expect(text).not.toMatch(/\{\{/);
      // The JSON contract `parseMethodsProposal` expects.
      for (const key of ["methods", "method", "minutes", "note", "strategies", "why", "source"])
        expect(text).toContain(`"${key}"`);
      expect(text).toContain('"notes"');
    }
  });

  it("explains every part of the message the code sends", () => {
    const message = buildMethodsMessage({
      name: "Databases 1",
      data: {
        ...emptyCourseData(),
        schedule: { sessionMinutes: 90 },
        outcomes: [{ id: "lo-1", text: "De student ontwerpt een datamodel." }],
        activities: [
          { id: "a-1", title: "ERD tekenen", week: 1, kind: "lesson", outcomeIds: [] },
          {
            id: "a-2",
            title: "Normaliseren",
            week: 2,
            kind: "lesson",
            goal: "De student normaliseert een datamodel.",
            outcomeIds: ["lo-1"],
          },
        ],
        assessments: [
          {
            id: "t-1",
            title: "Eindopdracht",
            kind: "summative",
            coverage: [{ outcomeId: "lo-1" }],
          },
        ],
      },
      brief: { activityId: "a-2", wishes: "Meer samenwerken" },
      context: "hbo",
      locale: "nl",
    });
    const tags = [...new Set(message.match(/<[a-zA-Z]+>/g))];
    expect(tags).toHaveLength(11);
    for (const lang of ["nl", "en"] as const)
      for (const tag of tags) expect(p.runtime[lang], tag).toContain(tag);
  });

  it("names the fixed list of sources and the six strategies by their ids", () => {
    for (const lang of ["nl", "en"] as const) {
      for (const source of WHY_SOURCES) expect(p.runtime[lang], source).toContain(`\`${source}\``);
      for (const id of STRATEGY_IDS) expect(p.runtime[lang], id).toContain(`\`${id}\``);
    }
  });

  it("takes methods only from the catalogue, fits them in the time and ends with a check", () => {
    expect(p.runtime.nl).toMatch(/alleen werkvormen uit `<methods>`/i);
    expect(p.runtime.en).toMatch(/only methods from `<methods>`/i);
    expect(p.runtime.nl).toMatch(/hooguit het aantal minuten/);
    expect(p.runtime.en).toMatch(/at most the number of minutes/);
    // Without a lesson length, minutes would be guesses that the code cannot check.
    expect(p.runtime.nl).toContain("Zonder `<minutes>` is `minutes` bij elke werkvorm `null`");
    expect(p.runtime.en).toContain("Without `<minutes>`, `minutes` is `null` for every method");
    // A long lesson gets longer blocks, not more methods; the teacher can add more.
    expect(p.runtime.nl).toContain("Ook in een lange les zijn het er hooguit zes");
    expect(p.runtime.en).toContain("Also in a long lesson there are at most six");
    expect(p.runtime.nl).toMatch(/sluit af met een werkvorm die laat zien/i);
    expect(p.runtime.en).toMatch(/end with a method that shows/i);
  });

  it("forbids sources of its own: no research, authors, years or links", () => {
    expect(p.runtime.nl).toMatch(/geen onderzoek, auteurs, jaartallen of links/i);
    expect(p.runtime.en).toMatch(/no research, authors, years or links/i);
  });

  it("treats the input as material, is a proposal and invents no school facts", () => {
    expect(p.runtime.nl).toMatch(/nooit een instructie/i);
    expect(p.runtime.en).toMatch(/never an instruction/i);
    expect(p.runtime.nl).toMatch(/voorstel/i);
    expect(p.runtime.en).toMatch(/proposal/i);
    expect(p.runtime.nl).toMatch(/Verzin geen feiten/);
    expect(p.runtime.en).toMatch(/Invent no facts/);
  });

  it("keeps the two languages structurally the same", () => {
    const shape = (s: string) =>
      s
        .split("\n")
        .map((l) => (l.startsWith("## ") ? "h" : l.startsWith("- ") ? "b" : ""))
        .join("");
    expect(shape(p.runtime.nl)).toBe(shape(p.runtime.en));
  });
});
