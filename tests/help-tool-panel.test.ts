import { describe, expect, it } from "vitest";
import { ALL_TOOLS } from "~/lib/registry";
import type { Tool } from "~/lib/registry/types";
import { getToolHelpOverlay, rawToolHelpOverlay } from "~/lib/help/registry";
import { parseToolHelp, toolHelpFor, toolHelpIssues } from "~/lib/help/toolHelp";

// Stuk 3 of the new design: the help panel on a tool page (Stappen, Wel en niet, Onderbouwing).
// The text comes from the tool's own help file, so the panel and /help/<id> never drift apart;
// a step names the fields it is about in a comment, which the full help page does not show.

const SAMPLE_NL = `## Wanneer gebruik je deze tool?

Als je iets wilt.

## Hoe werkt het?

1. **Upload het document.** PDF of Word, of plak de tekst. <!-- fields: document -->
2. **Vertel wat het is:** type en studiejaar. <!-- fields: documentType, studyYear -->
3. **Genereer.** Je krijgt een concept.

## Wat de tool wél en niet doet

### Wel

- Onderbouwt met **citaten**.
- Meldt wat ontbreekt.

### Niet

- Een cijfer geven.

## Tips

- Lees het concept kritisch.
`;

describe("parseToolHelp", () => {
  const help = parseToolHelp(SAMPLE_NL, "nl");

  it("reads the numbered steps: a bold title, the rest as detail, and the fields named", () => {
    expect(help.steps).toEqual([
      {
        title: "Upload het document",
        detail: "PDF of Word, of plak de tekst.",
        fields: ["document"],
      },
      {
        title: "Vertel wat het is",
        detail: "type en studiejaar.",
        fields: ["documentType", "studyYear"],
      },
      { title: "Genereer", detail: "Je krijgt een concept.", fields: [] },
    ]);
  });

  it("drops the comma after a bold title that ends mid-sentence", () => {
    const one = parseToolHelp(
      "## Hoe werkt het?\n\n1. **Zeg wat je wilt leren**, zo concreet mogelijk.\n",
      "nl",
    );
    expect(one.steps[0]).toEqual({
      title: "Zeg wat je wilt leren",
      detail: "zo concreet mogelijk.",
      fields: [],
    });
  });

  it("reads what the tool does and does not do, and the tips, as separate items", () => {
    expect(help.does).toEqual(["Onderbouwt met **citaten**.", "Meldt wat ontbreekt."]);
    expect(help.doesNot).toEqual(["Een cijfer geven."]);
    expect(help.tips).toEqual(["Lees het concept kritisch."]);
  });

  it("reads the English headings", () => {
    const en = parseToolHelp(
      SAMPLE_NL.replace("## Hoe werkt het?", "## How does it work?")
        .replace("## Wat de tool wél en niet doet", "## What the tool does and does not do")
        .replace("### Wel", "### Does")
        .replace("### Niet", "### Does not"),
      "en",
    );
    expect(en.steps).toHaveLength(3);
    expect(en.does).toHaveLength(2);
    expect(en.doesNot).toHaveLength(1);
  });

  it("gives empty lists for a file without these sections", () => {
    expect(parseToolHelp("## Iets anders\n\nTekst.", "nl")).toEqual({
      steps: [],
      does: [],
      doesNot: [],
      tips: [],
    });
  });
});

const fakeTool = (inputs: string[]): Tool =>
  ({
    ...ALL_TOOLS[0],
    id: "fake",
    slug: "fake",
    inputs: inputs.map((name) => ({ name, label: { nl: name, en: name }, kind: "text" })),
  }) as Tool;

describe("toolHelpIssues", () => {
  it("reports a step that names a field the tool does not have", () => {
    const issues = toolHelpIssues([fakeTool(["document"])], () => SAMPLE_NL);
    expect(issues.some((i) => i.includes("documentType"))).toBe(true);
  });

  it("reports a tool without a help file", () => {
    expect(toolHelpIssues([fakeTool([])], () => null)).toContain("fake (nl): no help file");
  });

  it("has nothing to report on the real registry: every tool has the new help, in both languages", () => {
    expect(toolHelpIssues(ALL_TOOLS)).toEqual([]);
  });
});

describe("the new help for every tool", () => {
  it.each(ALL_TOOLS.map((t) => [t.id]))(
    "%s has steps, Wel en niet and tips in NL and EN, alike",
    (id) => {
      const nl = parseToolHelp(rawToolHelpOverlay(id, "nl") ?? "", "nl");
      const en = parseToolHelp(rawToolHelpOverlay(id, "en") ?? "", "en");
      expect(nl.steps.length).toBeGreaterThanOrEqual(2);
      expect(nl.does.length).toBeGreaterThan(0);
      expect(nl.doesNot.length).toBeGreaterThan(0);
      expect(nl.tips.length).toBeGreaterThan(0);
      // The same steps point at the same fields in both languages.
      expect(en.steps.map((s) => s.fields)).toEqual(nl.steps.map((s) => s.fields));
      expect(en.does.length).toBe(nl.does.length);
      expect(en.doesNot.length).toBe(nl.doesNot.length);
      expect(en.tips.length).toBe(nl.tips.length);
      // Every step but the last one points at something in the form.
      expect(nl.steps.some((s) => s.fields.length > 0)).toBe(true);
    },
  );
});

describe("the help as shown on /help/<id>", () => {
  it.each(ALL_TOOLS.map((t) => [t.id]))("%s shows no comment, and keeps every step", (id) => {
    for (const lang of ["nl", "en"] as const) {
      const shown = getToolHelpOverlay(id, lang) ?? "";
      expect(shown).not.toContain("<!--");
      expect(parseToolHelp(shown, lang).steps.map((s) => s.title)).toEqual(
        parseToolHelp(rawToolHelpOverlay(id, lang) ?? "", lang).steps.map((s) => s.title),
      );
    }
  });
});

describe("toolHelpFor", () => {
  it("gives the panel each step's fields with their label, in the page's language", () => {
    const tool = ALL_TOOLS.find((t) => t.id === "stage-assessment")!;
    const help = toolHelpFor(tool, "nl");
    const first = help.steps[0]!;
    expect(first.fields[0]).toEqual({ name: "document", label: "Te beoordelen document" });
    expect(toolHelpFor(tool, "en").steps[0]!.fields[0]?.label).toBe("Document to assess");
  });
});

describe("the help points at the new button", () => {
  it("names 'Hoe werkt dit?' where it used to name the old panels", async () => {
    const { getMessages } = await import("~/lib/i18n");
    const { getTopic } = await import("~/lib/help/registry");
    expect(getMessages("nl").help.intro).toContain("Hoe werkt dit?");
    expect(getMessages("en").help.intro).toContain("How does this work?");
    for (const slug of ["getting-started", "using-tools"]) {
      expect(getTopic(slug, "nl")).toContain("Hoe werkt dit?");
      expect(getTopic(slug, "en")).toContain("How does this work?");
      expect(getTopic(slug, "nl")).not.toMatch(/Onderbouwing & bron|Hulp & voorbeelden/);
      expect(getTopic(slug, "en")).not.toMatch(/Rationale & source|Help & examples/);
    }
  });
});
