import { describe, expect, it } from "vitest";
import { getTopic } from "~/lib/help/registry";
import { HELP_SECTIONS } from "~/lib/help/sections";

/** Design routes, steps 2 to 4: the course opens on the design, each lesson a card. */
describe("help topic course-design", () => {
  it("is listed under your teaching, right after courses", () => {
    const teaching = HELP_SECTIONS.find((s) => s.id === "teaching")!.topics;
    expect(teaching.indexOf("course-design")).toBe(teaching.indexOf("courses") + 1);
  });

  it("explains duplicating, copying and switching off a card, in both languages (deel 5)", () => {
    const nl = getTopic("course-design", "nl") ?? "";
    const en = getTopic("course-design", "en") ?? "";
    expect(nl).toContain("## Een kaart dupliceren, kopiëren of uitzetten");
    for (const s of [
      "**Dupliceren:**",
      "**Kopiëren naar een ander ontwerp**",
      "**Zet op niet actief:**",
    ])
      expect(nl, s).toContain(s);
    expect(nl).toMatch(/controle, de voortgang, de studielast, Deze week, de kalender/);
    expect(en).toContain("## Duplicating, copying or switching off a card");
    for (const s of ["**Duplicate:**", "**Copy to another design**", "**Make inactive:**"])
      expect(en, s).toContain(s);
  });

  it("explains placing a design in a course and taking it out, in both languages (deel 6)", () => {
    const nl = getTopic("course-design", "nl") ?? "";
    const en = getTopic("course-design", "en") ?? "";
    expect(nl).toContain("## Onderbrengen bij een cursus en losmaken");
    for (const s of [
      "**Onderbrengen bij een cursus**",
      "**Verplaatsen:**",
      "**Kopiëren:**",
      "**Losmaken**",
      "**Workshop losmaken**",
      "mede-eigenaar",
    ])
      expect(nl, s).toContain(s);
    expect(en).toContain("## Placing in a course and taking out");
    for (const s of [
      "**Place in a course**",
      "**Move:**",
      "**Copy:**",
      "**Take out**",
      "**Take the workshop out**",
      "co-owner",
    ])
      expect(en, s).toContain(s);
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

  it("explains the size of a design: a workshop, a single lesson or a single test", () => {
    const nl = getTopic("course-design", "nl") ?? "";
    expect(nl).toContain("## Een cursus, workshop, losse les of losse toets");
    expect(nl).toContain("*Wat maak je?*");
    expect(nl).toContain("*Wat is het?*");
    const en = getTopic("course-design", "en") ?? "";
    expect(en).toContain("## A course, workshop, single lesson or single test");
    expect(en).toContain("*What are you making?*");
    expect(en).toContain("*What is it?*");
  });

  it("says the check and the steps ask each form only what it needs", () => {
    const nl = getTopic("course-design", "nl") ?? "";
    expect(nl).toContain("Een losse les en een workshop hoeven niet getoetst te worden");
    expect(nl).toContain("een losse toets hoeft niet onderwezen te worden");
    expect(nl).toContain("Alleen een cursus vraagt om EC");
    const en = getTopic("course-design", "en") ?? "";
    expect(en).toContain("A single lesson and a workshop need not be tested");
    expect(en).toContain("a single test need not be taught");
    expect(en).toContain("Only a course asks for EC");
  });

  it("says what each form asks when you make it, and that a single lesson or test is its one card", () => {
    const nl = getTopic("course-design", "nl") ?? "";
    expect(nl).toContain("Bij **Nieuw ontwerp** kies je eerst, onder *Wat maak je?*");
    expect(getTopic("course-design", "en")).toContain("Under **New design** you first choose");
    expect(nl).toContain(
      "Bij een workshop en een losse les vul je meteen de duur en de groepsgrootte in",
    );
    expect(nl).toContain("De ene les of toets staat meteen als kaart klaar");
    const en = getTopic("course-design", "en") ?? "";
    expect(en).toContain(
      "For a workshop and a single lesson you fill in the length and group size right away",
    );
    expect(en).toContain("The one lesson or test is ready as a card at once");
  });
});
