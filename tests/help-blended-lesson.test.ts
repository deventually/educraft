import { describe, expect, it } from "vitest";
import { getTopic, getToolHelpOverlay } from "~/lib/help/registry";

/** Blended lessons: an optional preparation and follow-up on the lesson card. */
describe("help on a blended lesson", () => {
  it("explains the preparation and follow-up on the card, in both languages", () => {
    expect(getTopic("course-design", "nl")).toContain(
      "## Een blended les: voorbereiding en verwerking",
    );
    expect(getTopic("course-design", "nl")).toContain("**Voorbereiding toevoegen**");
    expect(getTopic("course-design", "en")).toContain(
      "## A blended lesson: preparation and follow-up",
    );
    expect(getTopic("course-design", "en")).toContain("**Add preparation**");
  });

  it("says Les voorbereiden gets the preparation and follow-up too", () => {
    expect(getToolHelpOverlay("lesson-plan", "nl")).toContain(
      "ook de voorbereiding en de verwerking",
    );
    expect(getToolHelpOverlay("lesson-plan", "en")).toContain(
      "also the preparation and the follow-up",
    );
  });
});
