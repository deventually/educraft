import { describe, expect, it } from "vitest";
import { getTopic } from "~/lib/help/registry";

/** Sharing lesson notes with colleagues of the course (BESLUIT-2026-12-09-1). */
describe("help topic courses: sharing lesson notes", () => {
  it("explains ticking notes, who sees them with your name, and taking them back", () => {
    const nl = getTopic("courses", "nl") ?? "";
    const en = getTopic("courses", "en") ?? "";
    for (const s of [
      "**Deel met collega's**",
      "*Van collega's*",
      "**Niet meer delen**",
      "met je naam",
    ])
      expect(nl, s).toContain(s);
    for (const s of [
      "**Share with colleagues**",
      "*From colleagues*",
      "**Stop sharing**",
      "with your name",
    ])
      expect(en, s).toContain(s);
    expect(nl).not.toContain("Alleen jij ziet dit;");
  });
});
