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

describe("help topic courses: live voting (BESLUIT-2026-12-08-1)", () => {
  it("explains the code and QR, the results on the screen and what is kept", () => {
    const nl = getTopic("courses", "nl") ?? "";
    const en = getTopic("courses", "en") ?? "";
    for (const s of [
      "**Live stemmen**",
      "QR-code",
      "**Uitslag op het scherm**",
      "**Neem over**",
      "zonder account",
    ])
      expect(nl, s).toContain(s);
    for (const s of [
      "**Live voting**",
      "QR code",
      "**Results on the screen**",
      "**Take over**",
      "without an account",
    ])
      expect(en, s).toContain(s);
    expect(nl).not.toContain("Studenten zijn niet met LimeOnIt verbonden");
  });
});

describe("help topic courses: a lesson for a group or batch", () => {
  it("explains the label, giving it side by side, and no names", () => {
    const nl = getTopic("courses", "nl") ?? "";
    const en = getTopic("courses", "en") ?? "";
    for (const s of [
      "*Voor wie geef je deze les?*",
      "batch 1",
      "naast elkaar",
      "geen namen van studenten",
    ])
      expect(nl, s).toContain(s);
    for (const s of [
      "*Who are you giving this lesson to?*",
      "batch 1",
      "side by side",
      "no names of students",
    ])
      expect(en, s).toContain(s);
  });
});

describe("help topic courses: what is kept of the votes, per group", () => {
  it("explains that only totals are kept and the other groups are shown", () => {
    const nl = getTopic("courses", "nl") ?? "";
    const en = getTopic("courses", "en") ?? "";
    for (const s of ["alleen de totalen", "*Bij de andere groepen*"]) expect(nl, s).toContain(s);
    for (const s of ["only the totals", "*With the other groups*"]) expect(en, s).toContain(s);
  });
});

describe("help topic courses: own answers instead of colours", () => {
  it("explains that the colours are the default and own answers are possible", () => {
    const nl = getTopic("courses", "nl") ?? "";
    const en = getTopic("courses", "en") ?? "";
    expect(nl).toContain("*Eigen antwoorden in plaats van kleuren*");
    expect(en).toContain("*Own answers instead of colours*");
  });
});
