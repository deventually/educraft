import { describe, expect, it } from "vitest";
import { readingOf, totalOf } from "~/lib/vote/tally";

// Seam: from the class's votes to the reading the teacher records ("vooral groen" …), as advice.
describe("readingOf", () => {
  it("has nothing to say without votes", () => {
    expect(readingOf({ green: 0, mixed: 0, red: 0 })).toBeNull();
  });

  it("reads mostly green from seven in ten agreeing", () => {
    expect(readingOf({ green: 7, mixed: 2, red: 1 })).toBe("green");
    expect(readingOf({ green: 6, mixed: 3, red: 1 })).toBe("mixed");
  });

  it("reads mostly red from half or more not getting it", () => {
    expect(readingOf({ green: 2, mixed: 3, red: 5 })).toBe("red");
    expect(readingOf({ green: 3, mixed: 3, red: 4 })).toBe("mixed");
  });

  it("counts the votes", () => {
    expect(totalOf({ green: 2, mixed: 3, red: 5 })).toBe(10);
  });
});
