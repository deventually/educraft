import { describe, expect, it } from "vitest";
import { courseNameFrom, DOOR_IDS, DOORS, TELL_MAX } from "~/lib/start/doors";
import { getToolBySlug } from "~/lib/registry";
import { COURSE_LIMITS } from "~/lib/courses/schema";
import { DESIGN_LIMITS } from "~/lib/courses/design";

describe("the five doors on Start (design routes, step 5)", () => {
  it("are five, in the order of the design", () => {
    expect(DOOR_IDS).toEqual(["learn", "do", "assess", "material", "happening"]);
  });

  it("offer only tools that exist", () => {
    for (const door of DOORS)
      for (const slug of door.tools) expect(getToolBySlug(slug)).toBeTruthy();
  });

  it("take a story as long as the course description", () => {
    expect(TELL_MAX).toBe(DESIGN_LIMITS.description);
  });
});

describe("courseNameFrom", () => {
  it("takes the first sentence of the story", () => {
    expect(
      courseNameFrom("Databases 1 voor jaar 1, drie weken. Studenten ontwerpen een datamodel."),
    ).toBe("Databases 1 voor jaar 1, drie weken");
  });

  it("takes the first line", () => {
    expect(courseNameFrom("  Klantgesprek voeren\nmbo niveau 3")).toBe("Klantgesprek voeren");
  });

  it("cuts a long sentence at a word, with an ellipsis", () => {
    const name = courseNameFrom(
      "Ik wil een rollenspel doen over klantgesprekken voor mbo niveau 3 met twee uur per week en peerfeedback",
    );
    expect(name.length).toBeLessThanOrEqual(60);
    expect(name.endsWith("…")).toBe(true);
    expect(name).toBe("Ik wil een rollenspel doen over klantgesprekken voor mbo…");
  });

  it("stays within the course name limit and is empty for an empty story", () => {
    expect(courseNameFrom("x".repeat(500)).length).toBeLessThanOrEqual(COURSE_LIMITS.title);
    expect(courseNameFrom("   ")).toBe("");
  });
});
