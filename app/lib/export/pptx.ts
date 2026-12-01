/**
 * The PowerPoint writer (brief P30.4, `pptxgenjs`). It lays out the deck of `slides.ts`, so
 * the file holds what the preview shows. Accessible by design: every slide's title sits in a
 * real title placeholder (a screen reader reads it as the slide's heading), the reading order
 * is title then points, and the text carries the document language. A title slide opens the
 * deck. Without a template: LimeOnIt's own plain masters; with one, the school's (P30.7b).
 */
import JSZip from "jszip";
import PptxGenJS from "pptxgenjs";
import type { ExportDoc } from "./doc";
import { LANGUAGE } from "./docx";
import { fillPptxTemplate } from "./pptxTemplate";
import { toSlideDeck, withCover } from "./slides";

export const PPTX_TYPE =
  "application/vnd.openxmlformats-officedocument.presentationml.presentation";

const MASTER = "LIMEONIT";
const COVER = "LIMEONIT_TITLE";
const FONT = "Calibri";
/** lime-800 on white and slate-900 on white: both far above 4.5:1. */
const TITLE_COLOUR = "3F6212";
const TEXT_COLOUR = "0F172A";

/** The title slide: the result's title, large, on the same white with the lime band. */
function coverMaster(pptx: PptxGenJS) {
  pptx.defineSlideMaster({
    title: COVER,
    background: { color: "FFFFFF" },
    objects: [
      { rect: { x: 0, y: 0, w: "100%", h: 0.12, fill: { color: "84CC16" } } },
      {
        placeholder: {
          options: {
            name: "title",
            type: "title",
            x: 0.9,
            y: 2.4,
            w: 11.5,
            h: 2.2,
            fontFace: FONT,
            fontSize: 40,
            bold: true,
            color: TITLE_COLOUR,
            valign: "middle",
            align: "left",
          },
          text: "",
        },
      },
    ],
  });
}

function master(pptx: PptxGenJS) {
  pptx.defineSlideMaster({
    title: MASTER,
    background: { color: "FFFFFF" },
    objects: [
      { rect: { x: 0, y: 0, w: "100%", h: 0.12, fill: { color: "84CC16" } } },
      {
        placeholder: {
          options: {
            name: "title",
            type: "title",
            x: 0.6,
            y: 0.35,
            w: 12.1,
            h: 1.1,
            fontFace: FONT,
            fontSize: 32,
            bold: true,
            color: TITLE_COLOUR,
            valign: "middle",
            align: "left",
          },
          text: "",
        },
      },
      {
        placeholder: {
          options: {
            name: "body",
            type: "body",
            x: 0.6,
            y: 1.65,
            w: 12.1,
            h: 5.4,
            fontFace: FONT,
            fontSize: 24,
            color: TEXT_COLOUR,
            valign: "top",
          },
          text: "",
        },
      },
    ],
  });
}

/** The notes text as `pptxgenjs` writes it: one run, every line in it, marked en-US. */
const NOTES_RUN =
  /<a:p><a:r><a:rPr lang="[^"]*"([^>]*)\/><a:t>([^<]*)<\/a:t><\/a:r>(<a:endParaRPr[^>]*\/>)?<\/a:p>/g;

/**
 * `addNotes` puts every line in one run, so PowerPoint shows the notes as one block and reads
 * them as English. Rewrite each notes page: one paragraph per line, in the document language.
 */
async function notesPerLine(bytes: ArrayBuffer, lang: string): Promise<Uint8Array<ArrayBuffer>> {
  const zip = await JSZip.loadAsync(bytes);
  for (const name of Object.keys(zip.files).filter((f) =>
    /^ppt\/notesSlides\/[^/]+\.xml$/.test(f),
  )) {
    const xml = await zip.file(name)?.async("string");
    if (!xml) continue;
    zip.file(
      name,
      xml.replace(NOTES_RUN, (_, attrs: string, text: string) =>
        text
          .split(/\r?\n/)
          .filter((line) => line.trim())
          .map((line) => `<a:p><a:r><a:rPr lang="${lang}"${attrs}/><a:t>${line}</a:t></a:r></a:p>`)
          .join(""),
      ),
    );
  }
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" }) as Promise<
    Uint8Array<ArrayBuffer>
  >;
}

/**
 * The deck as PowerPoint: in LimeOnIt's own master, or, with `template` (an upload that passed
 * `checkPptxTemplate`), in the template's own layout (P30.7b).
 */
export async function exportDocToPptx(
  doc: ExportDoc,
  template?: Uint8Array,
): Promise<Uint8Array<ArrayBuffer>> {
  const deck = toSlideDeck(doc);
  const lang = LANGUAGE[deck.locale];
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.title = deck.title;
  pptx.company = "LimeOnIt";
  pptx.theme = { headFontFace: FONT, bodyFontFace: FONT };
  master(pptx);
  coverMaster(pptx);

  // A lesson plan without the headings still opens: only the title slide.
  const covered = withCover(deck);
  const slides = covered.length
    ? covered
    : [{ title: deck.title, points: [], notes: "", cover: true as const }];
  for (const s of slides) {
    const slide = pptx.addSlide({ masterName: s.cover ? COVER : MASTER });
    slide.addText(s.title, { placeholder: "title", lang });
    if (s.points.length)
      slide.addText(
        s.points.map((text) => ({ text, options: { bullet: true, breakLine: true, lang } })),
        { placeholder: "body", lang },
      );
    if (s.notes) slide.addNotes(s.notes);
  }
  const own = await notesPerLine(
    (await pptx.write({ outputType: "arraybuffer" })) as ArrayBuffer,
    lang,
  );
  if (!template) return own;
  return fillPptxTemplate(template, {
    title: deck.title,
    locale: deck.locale,
    lang,
    slides,
    notesSource: own,
  });
}
