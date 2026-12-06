import { describe, expect, it } from "vitest";
import { getTopic } from "~/lib/help/registry";

/** Lesson mode, step L1: giving a lesson phase by phase. */
describe("help topic courses: giving a lesson", () => {
  it("explains the way in, the presenter screen and where the notes stay", () => {
    const nl = getTopic("courses", "nl") ?? "";
    const en = getTopic("courses", "en") ?? "";
    expect(nl).toContain("## Een les geven");
    expect(en).toContain("## Giving a lesson");
    for (const s of [
      "**Geef deze les**",
      "**Open presenteerscherm**",
      "**Bewaar bij de les**",
      "*De vorige keer*",
      "Zonder AI",
    ])
      expect(nl, s).toContain(s);
    for (const s of [
      "**Teach this lesson**",
      "**Open presenter screen**",
      "**Keep with the lesson**",
      "*Last time*",
      "No AI",
    ])
      expect(en, s).toContain(s);
  });
});

describe("help topic courses: statements with colours", () => {
  it("explains the colours, the advice and that no student answer is kept", () => {
    const nl = getTopic("courses", "nl") ?? "";
    const en = getTopic("courses", "en") ?? "";
    for (const s of [
      "**stellingen**",
      "**Op het scherm**",
      "*Gemengd*",
      "nooit een antwoord van een student",
    ])
      expect(nl, s).toContain(s);
    for (const s of [
      "**statements**",
      "**On the screen**",
      "*Mixed*",
      "never an answer of a student",
    ])
      expect(en, s).toContain(s);
  });
});

describe("help topic courses: giving a lesson next to a presentation", () => {
  it("explains the clock off the screen and the floating timer", () => {
    const nl = getTopic("courses", "nl") ?? "";
    const en = getTopic("courses", "en") ?? "";
    for (const s of ["**Klok op het scherm**", "**Zwevende timer**", "PowerPoint"])
      expect(nl, s).toContain(s);
    for (const s of ["**Clock on the screen**", "**Floating timer**", "PowerPoint"])
      expect(en, s).toContain(s);
  });
});
