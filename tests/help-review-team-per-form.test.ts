import { describe, expect, it } from "vitest";
import { getTopic } from "~/lib/help/registry";

/** Ontwerpen per vorm: the review team reviews what each form has, and never asks for more. */
describe("help topic review-team: per form", () => {
  it("says which reviewers look at which form, and that they ask nothing the form does not have", () => {
    const nl = getTopic("review-team", "nl") ?? "";
    expect(nl).toContain("## Per vorm");
    expect(nl).toContain(
      "Een losse les heeft geen toetsen, dus AI-bestendigheid kijkt daar niet mee",
    );
    expect(nl).toContain("Een losse toets heeft geen lessen, dus de Ontwerper kijkt daar niet mee");
    expect(nl).toContain("vraagt geen reviewer om EC, weken of toetsen");
    const en = getTopic("review-team", "en") ?? "";
    expect(en).toContain("## Per form");
    expect(en).toContain("A single lesson has no tests, so AI resilience does not look at it");
    expect(en).toContain("A single test has no lessons, so the Designer does not look at it");
    expect(en).toContain("no reviewer asks for EC, weeks or tests");
  });
});
