import { describe, expect, it } from "vitest";
import { getTopic } from "~/lib/help/registry";

/** Design routes, step 6: the settings and the check of a design follow its form. */
describe("help topic courses: settings per form", () => {
  it("says what each form has under Instellingen en delen, and when the form can change", () => {
    const nl = getTopic("courses", "nl") ?? "";
    expect(nl).toContain("## Instellingen per vorm");
    expect(nl).toContain("Een workshop heeft geen EC, modulecode, examinatoren");
    expect(nl).toContain(
      "Een losse les heeft hetzelfde als een workshop, maar zonder collega's en contactvorm",
    );
    expect(nl).toContain("Een losse toets heeft het studiejaar en de examinatoren");
    expect(nl).toContain("Een vorm die niet past, kun je niet kiezen");
    expect(nl).toContain("de dekkingsmatrix (als er toetsen zijn)");
    const en = getTopic("courses", "en") ?? "";
    expect(en).toContain("## Settings per form");
    expect(en).toContain("A workshop has no EC, module code, examiners");
    expect(en).toContain(
      "A single lesson has what a workshop has, without colleagues or delivery mode",
    );
    expect(en).toContain("A single test has the study year and the examiners");
    expect(en).toContain("A form that does not fit cannot be chosen");
    expect(en).toContain("the coverage matrix (when there are tests)");
  });
});
