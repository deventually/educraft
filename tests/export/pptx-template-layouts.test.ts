import { readFileSync } from "node:fs";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { toExportDoc } from "~/lib/export/doc";
import { exportDocToPptx } from "~/lib/export/pptx";

/**
 * A school's template, used the way the school made it: its title slide opens the deck, the
 * content goes in its "Title and Content" layout, and the text stays inside the school's text
 * area at the school's own font size.
 */
const school = new Uint8Array(readFileSync("tests/fixtures/template-school.pptx"));
const outline = { opening: "Leerdoel", phases: "Lesverloop", closing: "Terugkomen" };

function lesson(markdown: string, locale: "nl" | "en" = "nl") {
  return toExportDoc({
    title: "Fotosynthese voor havo 4",
    locale,
    sections: [{ heading: null, kind: "slides", slides: outline, markdown }],
  });
}

const short = [
  "## Leerdoel",
  "",
  "De leerling legt fotosynthese uit.",
  "",
  "## Lesverloop",
  "",
  "### Uitleg (15 min)",
  "",
  "- Licht",
  "- Water",
].join("\n");

async function open(bytes: Uint8Array) {
  const zip = await JSZip.loadAsync(bytes);
  const read = (f: string) => zip.file(f)?.async("string") ?? Promise.resolve("");
  const files = Object.keys(zip.files)
    .filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f))
    .sort((a, b) => Number(a.match(/\d+/g)?.at(-1)) - Number(b.match(/\d+/g)?.at(-1)));
  return {
    slides: await Promise.all(files.map(read)),
    layouts: await Promise.all(
      files.map(async (f) => {
        const rels = await read(`${f.replace("slides/", "slides/_rels/")}.rels`);
        return rels.match(/slideLayouts\/(slideLayout\d+\.xml)/)?.[1];
      }),
    ),
  };
}

/** The template with some of its parts changed. */
async function changed(changes: Record<string, (xml: string) => string>) {
  const zip = await JSZip.loadAsync(school);
  for (const [name, change] of Object.entries(changes))
    zip.file(name, change((await zip.file(name)?.async("string")) ?? ""));
  return zip.generateAsync({ type: "uint8array" });
}

const texts = (xml: string) => [...xml.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => m[1]);

describe("a deck in the school's template", () => {
  it("opens with the template's own title slide, carrying the result's title", async () => {
    const file = await open(await exportDocToPptx(lesson(short), school));
    expect(file.layouts[0]).toBe("slideLayout1.xml");
    expect(file.slides[0]).toMatch(/<p:ph type="ctrTitle"\/>/);
    expect(texts(file.slides[0] ?? "")).toEqual(["Fotosynthese voor havo 4"]);
    expect(file.layouts.slice(1)).toEqual(["slideLayout2.xml", "slideLayout2.xml"]);
  });

  it("uses the content layout for the title slide when the template has no title layout", async () => {
    const noTitleLayout = await changed({
      "ppt/slideLayouts/slideLayout1.xml": (x) =>
        x.replace('type="title"', 'type="cust"').replace('type="ctrTitle"', 'type="pic"'),
    });
    const file = await open(await exportDocToPptx(lesson(short), noTitleLayout));
    expect(file.layouts[0]).toBe("slideLayout2.xml");
    expect(file.slides[0]).toMatch(/<p:ph type="title"\/>/);
    expect(texts(file.slides[0] ?? "")).toEqual(["Fotosynthese voor havo 4"]);
  });

  it("names the content placeholder exactly as the layout does, so its style comes along", async () => {
    const typed = await changed({
      "ppt/slideLayouts/slideLayout2.xml": (x) =>
        x.replace('<p:ph idx="1"/>', '<p:ph type="body" idx="1"/>'),
    });
    const file = await open(await exportDocToPptx(lesson(short), typed));
    expect(file.slides[1]).toContain('<p:ph type="body" idx="1"/>');
  });

  it("picks the school's content layout by its name when it is not marked as one", async () => {
    // A home-made template: the title slide has a free text box, and "Titel en inhoud" is a
    // custom layout. The deck's content still goes in "Titel en inhoud".
    const custom = await changed({
      "ppt/slideLayouts/slideLayout1.xml": (x) => x.replace('type="subTitle" ', ""),
      "ppt/slideLayouts/slideLayout2.xml": (x) =>
        x
          .replace('type="obj"', 'type="cust"')
          .replace('name="Title and Content"', 'name="Titel en inhoud"'),
    });
    const file = await open(await exportDocToPptx(lesson(short), custom));
    expect(file.layouts.slice(1)).toEqual(["slideLayout2.xml", "slideLayout2.xml"]);
  });

  it("moves points that do not fit the school's text area to a next slide, never shrinking them", async () => {
    const long = (n: number) =>
      `- Stap ${n}: de leerlingen lezen de tekst over bladgroenkorrels en schrijven bij elke alinea één vraag op die ze aan een klasgenoot stellen.`;
    const markdown = [
      "## Lesverloop",
      "",
      "### Uitleg (15 min)",
      "",
      "Uitleg voor de docent.",
      "",
      ...[1, 2, 3, 4, 5].map(long),
    ].join("\n");
    const file = await open(await exportDocToPptx(lesson(markdown), school));
    const titles = file.slides.map((s) => texts(s)[0]);
    expect(titles[1]).toBe("Uitleg (15 min)");
    expect(titles.slice(2).every((t) => t === "Uitleg (15 min) (vervolg)")).toBe(true);
    expect(file.slides.length).toBeGreaterThan(2);
    // Every step is there once, in order, and no slide sets its own (smaller) font size.
    const steps = file.slides.flatMap(texts).filter((t) => t?.startsWith("Stap "));
    expect(steps.map((s) => s?.slice(0, 6))).toEqual([
      "Stap 1",
      "Stap 2",
      "Stap 3",
      "Stap 4",
      "Stap 5",
    ]);
    expect(file.slides.join("")).not.toMatch(/ sz="|fontScale/);
  });

  it("keeps points that fit together on one slide", async () => {
    const file = await open(await exportDocToPptx(lesson(short), school));
    expect(file.slides).toHaveLength(3);
  });

  it("says 'continued' in an English deck", async () => {
    const long = (n: number) =>
      `- Step ${n}: the students read the text about chloroplasts and write one question for a classmate next to each paragraph.`;
    const markdown = [
      "## Lesverloop",
      "",
      "### Explanation (15 min)",
      "",
      ...[1, 2, 3, 4, 5].map(long),
    ].join("\n");
    const file = await open(await exportDocToPptx(lesson(markdown, "en"), school));
    expect(texts(file.slides.at(-1) ?? "")[0]).toBe("Explanation (15 min) (continued)");
  });
});

describe("splitting by the school's text area", () => {
  it("fills a slide before it goes on, instead of splitting at a fixed number first", async () => {
    // Seven short steps: the standard splits them 6 + 1; the school's area takes six per slide
    // as well, and never leaves a third slide with one step.
    const markdown = [
      "## Lesverloop",
      "",
      "### Uitleg (15 min)",
      "",
      ...[1, 2, 3, 4, 5, 6, 7].map((n) => `- Stap ${n}`),
    ].join("\n");
    const file = await open(await exportDocToPptx(lesson(markdown), school));
    expect(file.slides.slice(1).map((s) => texts(s).length - 1)).toEqual([6, 1]);
  });

  it("puts a step of a slide that was split for length on the slide where room is left", async () => {
    // Four of these fit the school's area: seven go 4 + 3, not 4 + 2 + 1 (the standard's 6 + 1, each fitted).
    const step = (n: number) => `- Stap ${n}: lees de tekst en schrijf één vraag op het bord.`;
    const markdown = [
      "## Lesverloop",
      "",
      "### Uitleg (15 min)",
      "",
      ...[1, 2, 3, 4, 5, 6, 7].map(step),
    ].join("\n");
    const file = await open(await exportDocToPptx(lesson(markdown), school));
    expect(file.slides.slice(1).map((s) => texts(s).length - 1)).toEqual([4, 3]);
  });
});
