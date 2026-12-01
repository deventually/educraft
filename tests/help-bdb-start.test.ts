import { describe, expect, it } from "vitest";
import { getTopic } from "~/lib/help/registry";

/** BDB/BKE step 5: a calmer start, and the anchor asked when you begin a learning outcome. */
describe("help topic bdb-bke: getting started", () => {
  it("explains the four short questions and where the anchor is asked now", () => {
    const nl = getTopic("bdb-bke", "nl") ?? "";
    const en = getTopic("bdb-bke", "en") ?? "";
    for (const s of [
      "vier korte vragen",
      "*Hoe je schrijft*",
      "*Waar gaat dit hoofdstuk over?*",
      "alleen de criteria die niet letterlijk in je formulier staan",
    ])
      expect(nl, s).toContain(s);
    for (const s of [
      "four short questions",
      "*How you write*",
      "*What is this chapter about?*",
      "only the criteria that are not in your form word for word",
    ])
      expect(en, s).toContain(s);
    expect(nl).not.toContain("je anker per leeruitkomst en je inleverdatum");
    expect(nl).not.toContain("Het **dagplan** op het overzicht");
    expect(en).not.toContain("The **day plan** on the overview");
  });
});
