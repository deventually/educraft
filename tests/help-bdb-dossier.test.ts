import { describe, expect, it } from "vitest";
import { getTopic } from "~/lib/help/registry";

/** BDB/BKE steps 3 and 6: the dossier with Vandaag, and Inleveren with only what is open. */
describe("help topic bdb-bke: your dossier and handing in", () => {
  it("explains Vandaag, the blocks, More and the two tabs", () => {
    const nl = getTopic("bdb-bke", "nl") ?? "";
    const en = getTopic("bdb-bke", "en") ?? "";
    for (const s of [
      "**Vandaag.**",
      "*Liever iets anders doen?*",
      "één blokje per criterium",
      "*Meer*",
      "*Inleveren*",
    ])
      expect(nl, s).toContain(s);
    for (const s of [
      "**Today.**",
      "*Rather do something else?*",
      "one block per criterion",
      "*More*",
      "*Hand in*",
    ])
      expect(en, s).toContain(s);
    expect(nl).not.toContain("De knop *Volgende stap*");
    expect(en).not.toContain("The *Next step* button");
  });

  it("says Inleveren shows only what is still open", () => {
    expect(getTopic("bdb-bke", "nl")).toContain("zie je alleen wat nog open staat");
    expect(getTopic("bdb-bke", "en")).toContain("shows only what is still open");
  });

  it("finds Grill me over the whole dossier under More, not on a Write tab", () => {
    const nl = getTopic("bdb-bke", "nl") ?? "";
    const en = getTopic("bdb-bke", "en") ?? "";
    expect(nl).toContain("Onder *Meer* op je dossier staat één knop *Grill me*");
    expect(en).toContain("Under *More* on your dossier is one *Grill me* button");
    expect(nl).not.toContain("tabblad *Schrijven*");
    expect(en).not.toContain("*Write* tab");
  });

  it("explains de stapel: put everything down, what the form still asks, a request to copy", () => {
    const nl = getTopic("bdb-bke", "nl") ?? "";
    const en = getTopic("bdb-bke", "en") ?? "";
    for (const s of [
      "**De stapel.**",
      "*Dit vraagt je formulier nog*",
      "*Vraag erom*",
      "LimeOnIt verstuurt niets",
    ])
      expect(nl, s).toContain(s);
    for (const s of [
      "**The pile.**",
      "*What your form still asks for*",
      "*Ask for it*",
      "LimeOnIt sends nothing",
    ])
      expect(en, s).toContain(s);
  });
});
