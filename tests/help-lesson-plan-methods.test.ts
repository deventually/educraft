import { describe, expect, it } from "vitest";
import { getTopic, getToolHelpOverlay } from "~/lib/help/registry";

/** Ontwerpen vanuit werkvormen: Les voorbereiden opened from a lesson starts from its methods. */
describe("help: the methods of a lesson go along to Les voorbereiden", () => {
  it("says so in the tool's own help, at the fixed parts", () => {
    expect(getToolHelpOverlay("lesson-plan", "nl")).toContain(
      "Open je de tool vanuit een les, dan staan de werkvormen van die les hier al",
    );
    expect(getToolHelpOverlay("lesson-plan", "en")).toContain(
      "Open the tool from a lesson and the methods of that lesson are already here",
    );
  });

  it("says so in the course help, with fysiek or online from the card", () => {
    expect(getTopic("courses", "nl")).toContain(
      "de werkvormen die op de kaart staan, in hun volgorde, en of de les fysiek of online is",
    );
    expect(getTopic("courses", "en")).toContain(
      "the methods on the card, in their order, and whether the lesson is on site or online",
    );
  });
});
