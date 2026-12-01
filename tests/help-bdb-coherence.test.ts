import { describe, expect, it } from "vitest";
import { getTopic } from "~/lib/help/registry";

/** BDB/BKE step 7: de rode draad, its own section of the help topic. */
describe("help topic bdb-bke: de rode draad", () => {
  it("explains the button in Inleveren, the quotes and that it is advice only", () => {
    const nl = getTopic("bdb-bke", "nl") ?? "";
    const en = getTopic("bdb-bke", "en") ?? "";
    for (const s of [
      "## De rode draad",
      "*Zoek tegenstrijdigheden*",
      "letterlijk",
      "twee hoofdstukken",
      "alleen advies",
    ])
      expect(nl, s).toContain(s);
    for (const s of [
      "## The red thread",
      "*Look for contradictions*",
      "word for word",
      "two chapters",
      "advice only",
    ])
      expect(en, s).toContain(s);
  });
});
