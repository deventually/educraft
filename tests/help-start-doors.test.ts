import { describe, expect, it } from "vitest";
import { getTopic } from "~/lib/help/registry";

describe("help: the five doors on Start (design routes, step 5)", () => {
  it("explains where you start, in both languages", () => {
    const nl = getTopic("getting-started", "nl");
    expect(nl).toContain("## Waar begin je mee?");
    for (const door of [
      "Ik weet wat ze moeten leren",
      "Ik weet wat ik wil doen",
      "Ik weet hoe ik toets",
      "Ik heb al materiaal",
      "Er speelt iets",
    ])
      expect(nl).toContain(`*${door}*`);
    expect(nl).toContain("*Doe een voorstel*");
    const en = getTopic("getting-started", "en");
    expect(en).toContain("## Where do you start?");
    for (const door of [
      "I know what they need to learn",
      "I know what I want to do",
      "I know how I'll assess",
      "I already have material",
      "Something is going on",
    ])
      expect(en).toContain(`*${door}*`);
    expect(en).toContain("*Make a proposal*");
  });

  it("explains the tool page by moment (design routes, step 6)", () => {
    const nl = getTopic("getting-started", "nl");
    expect(nl).toContain("per moment, zoals *Een les maken* of *Nakijken en terugkoppelen*");
    expect(nl).not.toContain("Plannen & ontwerpen");
    const en = getTopic("getting-started", "en");
    expect(en).toContain("by moment, such as *Making a lesson* or *Marking and feedback*");
    expect(en).not.toContain("Plan & design");
  });
});
