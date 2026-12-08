import { describe, expect, it } from "vitest";
import { CHOICES_MAX, CHOICE_MAX, choiceKeys, letterOf, readChoices } from "~/lib/vote/choices";

// Seam: a statement's own answers ("Ja / Nee", "1NF / 2NF / 3NF") instead of the colours.
describe("own answers", () => {
  it("are read one per line, trimmed, each once, empty lines left out", () => {
    expect(readChoices(" Ja \n\nNee\nja\n")).toEqual(["Ja", "Nee"]);
  });

  it("need at least two, and keep at most six of at most sixty characters", () => {
    expect(readChoices("Alleen deze")).toBeNull();
    expect(readChoices("")).toBeNull();
    expect(readChoices("a\nb\nc\nd\ne\nf\ng\nh")).toHaveLength(CHOICES_MAX);
    expect(readChoices(`${"x".repeat(90)}\ny`)?.[0]).toHaveLength(CHOICE_MAX);
  });

  it("are counted by place; without own answers the colours count", () => {
    expect(choiceKeys(["Ja", "Nee"])).toEqual(["0", "1"]);
    expect(choiceKeys(undefined)).toEqual(["green", "mixed", "red"]);
  });

  it("carry a letter, so nobody relies on colour or place alone", () => {
    expect([0, 1, 5].map(letterOf)).toEqual(["A", "B", "F"]);
  });
});
