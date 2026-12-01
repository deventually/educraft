import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The help says where things are in the menu, so it moves along with the menu
// (plan "eenvoudiger beheer en navigatie", steps 1 and 2).

const topic = (id: string, lang: "nl" | "en") =>
  readFileSync(`app/content/help/topics/${id}.${lang}.md`, "utf8");

describe("help follows the menu", () => {
  it("finds programmes under Onderwijs, not via the Cursussen page", () => {
    expect(topic("programmes", "nl")).toContain("in het menu **Onderwijs**");
    expect(topic("programmes", "en")).toContain("in the **Education** menu");
  });

  it("calls the own AI use 'Mijn AI-gebruik'", () => {
    expect(topic("usage", "nl")).toContain("**Mijn AI-gebruik**");
    expect(topic("usage", "en")).toContain("**My AI use**");
  });

  it("finds your work under Mijn werk, its own place in the main menu", () => {
    expect(topic("saved-work", "nl")).toContain("in het hoofdmenu onder **Mijn werk**");
    expect(topic("saved-work", "en")).toContain("in the main menu under **My work**");
  });

  it("explains going on in the tool and the versions of a piece of work", () => {
    expect(topic("saved-work", "nl")).toContain("**Ga verder in de tool**");
    expect(topic("saved-work", "nl")).toContain("**Verwijder deze versie**");
    expect(topic("saved-work", "en")).toContain("**Continue in the tool**");
    expect(topic("saved-work", "en")).toContain("**Delete this version**");
    expect(topic("saved-work", "nl")).toContain("**Wijzig titel**");
    expect(topic("saved-work", "en")).toContain("**Edit title**");
  });

  it("says that a kept report and the names come back, only for you, and when they go", () => {
    expect(topic("saved-work", "nl")).toContain("## Studentwerk bewaren");
    expect(topic("saved-work", "en")).toContain("## Keeping student work");
    expect(topic("saved-work", "nl")).toContain("versleuteld");
    expect(topic("saved-work", "en")).toContain("encrypted");
    expect(topic("saved-work", "nl")).toContain("na een jaar");
    expect(topic("saved-work", "en")).toContain("after a year");
  });

  it("calls the saved work 'Mijn werk' everywhere in the help", () => {
    for (const id of ["saved-work", "getting-started", "using-tools", "courses"]) {
      expect(topic(id, "nl")).not.toContain("Eerder gemaakt");
      expect(topic(id, "en")).not.toContain("Earlier work");
    }
  });

  it("calls the own teaching context 'Mijn onderwijscontext'", () => {
    expect(topic("context-profiles", "nl")).toContain("**Mijn onderwijscontext**");
    expect(topic("context-profiles", "en")).toContain("**My teaching context**");
  });

  it("starts the admin help at the overview, with the setup list", () => {
    expect(topic("admin", "nl")).toContain("## Overzicht en inrichten");
    expect(topic("admin", "en")).toContain("## Overview and setup");
    expect(topic("admin", "nl")).toContain("## Faculteiten en opleidingen");
    expect(topic("admin", "en")).toContain("## Faculties and programmes");
  });

  it("explains the never-words page and the gate's counters (anonymiseerpoort PR 5)", () => {
    expect(topic("admin", "nl")).toContain("## Anonimiseren");
    expect(topic("admin", "en")).toContain("## Anonymising");
    expect(topic("admin", "nl")).toMatch(/nooit wie/);
    expect(topic("admin", "en")).toMatch(/never who/);
    expect(topic("admin", "nl")).toMatch(/anonimiseerpoort/i);
    expect(topic("admin", "en")).toMatch(/anonymiser gate/i);
  });
});
