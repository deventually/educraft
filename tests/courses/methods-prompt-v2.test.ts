import { describe, expect, it } from "vitest";
import { buildMethodsMessage } from "~/lib/courses/designMethods";
import { emptyCourseData } from "~/lib/courses/schema";
import { getPrompt } from "~/lib/prompts";

/**
 * Ontwerpen vanuit werkvormen, deel 2: v2 is v1 plus where the lesson takes place. v1 stays
 * registered (its own test) while it is measured against v2.
 */
describe("lesson-methods@v2 prompt", () => {
  const v1 = getPrompt("lesson-methods@v1");
  const v2 = getPrompt("lesson-methods@v2");

  it("explains every part of the message, the place of the lesson included", () => {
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
            place: "online",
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
    expect(tags).toHaveLength(12);
    for (const lang of ["nl", "en"] as const) {
      for (const tag of tags) expect(v2.runtime[lang], tag).toContain(tag);
      expect(v2.runtime[lang]).toContain("Voice & Bounds");
      expect(v2.runtime[lang]).not.toMatch(/\{\{/);
    }
  });

  it("picks methods that work online for an online lesson, and says how", () => {
    expect(v2.runtime.nl).toContain(
      "Is de les `online`, kies dan alleen werkvormen die live online kunnen",
    );
    expect(v2.runtime.en).toContain(
      "When the lesson is `online`, choose only methods that work live online",
    );
    expect(v2.runtime.nl).toContain("Zonder `<place>` zeg je niets over waar de les is.");
    expect(v2.runtime.en).toContain("Without `<place>` you say nothing about where the lesson is.");
    expect(v2.verbatim).toMatch(/online/);
  });

  it("is v1 with only the place added", () => {
    for (const lang of ["nl", "en"] as const) {
      const added = v2.runtime[lang]
        .split("\n")
        .filter((l) => !v1.runtime[lang].split("\n").includes(l));
      expect(added).toHaveLength(2);
    }
  });
});
