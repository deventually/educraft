import { describe, expect, it } from "vitest";
import { getTopic } from "~/lib/help/registry";

/** Ontwerpen per vorm: "In grote lijnen ontwerpen" asks each form only what it has. */
describe("help topic course-design: outcomes per form", () => {
  it("says the start form asks EC and weeks only of a course, and how many outcomes a form gets", () => {
    const nl = getTopic("course-design", "nl") ?? "";
    expect(nl).toContain("*In grote lijnen ontwerpen* vraagt alleen bij een cursus om EC en weken");
    expect(nl).toContain("een of twee lesdoelen");
    const en = getTopic("course-design", "en") ?? "";
    expect(en).toContain("*Design in broad outline* asks only a course for EC and weeks");
    expect(en).toContain("one or two lesson goals");
  });
});
