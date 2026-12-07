import { describe, expect, it } from "vitest";
import { getTopic } from "~/lib/help/registry";

/** The design routes, first route step: the AI proposes the methods of one lesson. */
describe("help topic courses: methods of a lesson", () => {
  it("explains the proposal, the fixed list, the reasons and how to switch it off", () => {
    const nl = getTopic("courses", "nl") ?? "";
    const en = getTopic("courses", "en") ?? "";
    expect(nl).toContain("## Werkvormen bij een les");
    expect(en).toContain("## Methods of a lesson");
    for (const s of [
      "**Werkvormen laten voorstellen**",
      "vaste lijst van vijftig werkvormen",
      "**Waarom?**",
      "Voorstel van de app, zonder bron",
      "per team uitzetten",
      "*Les voorbereiden*",
      "**Zelf een werkvorm toevoegen**",
      "een online les krijgt alleen werkvormen die live online kunnen",
    ])
      expect(nl, s).toContain(s);
    for (const s of [
      "**Have methods proposed**",
      "fixed list of fifty methods",
      "**Why?**",
      "A proposal of the app, without a source",
      "switch it off per team",
      "*Prepare a lesson*",
      "**Add a method yourself**",
      "an online lesson only gets methods that work live online",
    ])
      expect(en, s).toContain(s);
  });
});
