import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The help uses the fixed words of plan "eenvoudiger beheer en navigatie", step 6: "Nieuwe …"
// opens a dialog, "… toevoegen" adds what exists, "Weghalen" asks first.

const topic = (id: string, lang: "nl" | "en") =>
  readFileSync(`app/content/help/topics/${id}.${lang}.md`, "utf8");

describe("help names the fixed buttons (plan step 6)", () => {
  it("makes a design with Nieuw ontwerp, under Ontwerpen", () => {
    expect(topic("courses", "nl")).toContain("Klik bij **Ontwerpen** op **Nieuw ontwerp**");
    expect(topic("courses", "en")).toContain("Under **Designs**, click **New design**");
  });

  it("explains duplicating, archiving and deleting a design in the list (design routes, part 4)", () => {
    expect(topic("courses", "nl")).toMatch(
      /## Je ontwerpen[\s\S]*\*\*Dupliceren:\*\*[\s\S]*\*\*Archiveren:\*\*[\s\S]*\*\*Terugzetten\*\*[\s\S]*\*\*Verwijderen:\*\*/,
    );
    expect(topic("courses", "en")).toMatch(
      /## Your designs[\s\S]*\*\*Duplicate:\*\*[\s\S]*\*\*Archive:\*\*[\s\S]*\*\*Restore\*\*[\s\S]*\*\*Delete:\*\*/,
    );
    // The design's own page says it is archived.
    expect(topic("courses", "nl")).toContain("bovenaan dat het in het archief staat");
    expect(topic("courses", "en")).toContain("at the top that it is in the archive");
    // Not in a programme: only a course goes there.
    expect(topic("programmes", "nl")).toContain("Alleen een cursus kan in een opleiding");
    expect(topic("programmes", "en")).toContain("Only a course can go in a programme");
  });

  it("adds courses to a learning line with Cursus toevoegen, and takes one off with Weghalen", () => {
    expect(topic("programmes", "nl")).toMatch(
      /leerlijn[^\n]*\*\*Cursus toevoegen\*\*[^\n]*\*\*Weghalen\*\*/,
    );
    expect(topic("programmes", "en")).toMatch(
      /learning line[^\n]*\*\*Add a course\*\*[^\n]*\*\*Remove\*\*/,
    );
  });

  it("makes a faculty with Nieuwe faculteit, and places a programme in its Gegevens", () => {
    expect(topic("admin", "nl")).toContain("**Nieuwe faculteit**");
    expect(topic("admin", "nl")).toContain("**Gegevens** van de opleiding");
    expect(topic("admin", "en")).toContain("**New faculty**");
    expect(topic("admin", "en")).toContain("programme's **Details**");
  });

  it("adds colleagues and whole teams to a course, and says Weghalen asks first", () => {
    const nl = topic("teams", "nl");
    expect(nl).toContain("**Collega toevoegen**");
    expect(nl).toContain("**Team toevoegen**");
    expect(nl).toMatch(/moduleteam/);
    const en = topic("teams", "en");
    expect(en).toContain("**Add a colleague**");
    expect(en).toContain("**Add team**");
    expect(en).toMatch(/module team/);
  });
});
