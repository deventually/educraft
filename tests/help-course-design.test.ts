import { describe, expect, it } from "vitest";
import { getTopic } from "~/lib/help/registry";
import { HELP_SECTIONS } from "~/lib/help/sections";

/** Design routes, steps 2 to 4: the course opens on the design, each lesson a card. */
describe("help topic course-design", () => {
  it("is listed under your teaching, right after courses", () => {
    const teaching = HELP_SECTIONS.find((s) => s.id === "teaching")!.topics;
    expect(teaching.indexOf("course-design")).toBe(teaching.indexOf("courses") + 1);
  });

  it("explains the three tabs, the card, the method by goal and the strategies", () => {
    const nl = getTopic("course-design", "nl") ?? "";
    const en = getTopic("course-design", "en") ?? "";
    for (const s of [
      "**Ontwerp**",
      "**Instellingen en delen**",
      "**Verplaats naar week:**",
      "slaat vanzelf op",
      "**Verdiep met**",
      "**Kies een werkvorm bij een doel**",
      "bijlage G",
      "geen bron",
      "Oude links",
    ])
      expect(nl, s).toContain(s);
    for (const s of [
      "**Design**",
      "**Settings and sharing**",
      "**Move to week:**",
      "saves itself",
      "**Deepen with**",
      "**Choose a method by goal**",
      "appendix G",
      "not a source",
      "Old links",
    ])
      expect(en, s).toContain(s);
  });

  it("the courses topic names the three tabs, not the five old ones", () => {
    const nl = getTopic("courses", "nl") ?? "";
    expect(nl).toContain("De cursuspagina heeft drie tabbladen");
    expect(nl).not.toContain("het tabblad Overzicht");
    expect(getTopic("courses", "en")).toContain("The course page has three tabs");
  });
});
