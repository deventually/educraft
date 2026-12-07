import { describe, expect, it } from "vitest";
import { getTopic } from "~/lib/help/registry";

/** Ontwerpen vanuit werkvormen: a single lesson can start from a method of the fixed list. */
describe("help topic course-design: a lesson that starts from a method", () => {
  it("says so where the single lesson is explained, in both languages", () => {
    expect(getTopic("course-design", "nl")).toContain(
      "Bij een losse les kun je ook meteen een werkvorm uit de vaste lijst kiezen",
    );
    expect(getTopic("course-design", "en")).toContain(
      "For a single lesson you can also pick a method from the fixed list straight away",
    );
  });
});
