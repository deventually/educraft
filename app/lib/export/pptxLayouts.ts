/**
 * Reading a school's PowerPoint template (P30.7b): which of its layouts the deck goes in, and how
 * much text its content area holds. The title slide goes in the template's own title layout; the
 * content in its "Title and Content" layout, found by type first and then by name, so a
 * home-made template with custom layouts works too. The text keeps the school's font size: what
 * does not fit the content area goes to a next slide (`fitPoints`), never smaller, because
 * PowerPoint only shrinks text to fit once someone edits it.
 */
import type JSZip from "jszip";

/** A layout the deck can use: its file and the placeholders as the slide must name them. */
export interface LayoutUse {
  file: string;
  /** The title placeholder's type: `title` or `ctrTitle`. */
  titleType: string;
}

export interface ContentLayout extends LayoutUse {
  /** The content placeholder's attributes exactly as the layout has them, e.g. `type="body" idx="1"`. */
  bodyPh: string;
  /** What the content area holds, if the template says enough to tell. */
  room: Room | null;
}

/** The content area in points, and the school's text in it. */
export interface Room {
  width: number;
  height: number;
  /** Height of one line of text. */
  line: number;
  /** Space above each point. */
  before: number;
  /** Width of an average character, on the safe side. */
  char: number;
}

export interface TemplateLayouts {
  content: ContentLayout;
  cover: LayoutUse;
}

const EMU_PER_PT = 12700;
/** An average character is about half the font size wide; a little more, so we split rather than overflow. */
const CHAR_WIDTH = 0.55;
const CONTENT_NAME = /title (and|&) content|titel (en|&) inhoud|titel, inhoud/i;
const LOOSE_CONTENT_NAME = /content|inhoud|tekst|text/i;
const COVER_NAME = /title slide|titeldia|titelslide|voorblad|cover/i;

const read = async (zip: JSZip, name: string) => (await zip.file(name)?.async("string")) ?? "";
const attr = (xml: string, name: string) => xml.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];
const num = (xml: string | undefined, name: string) => {
  const v = xml ? attr(xml, name) : undefined;
  return v === undefined ? undefined : Number(v);
};

/** The shapes of a layout or master that are placeholders, with their `<p:ph>` attributes. */
function placeholders(xml: string) {
  return [...xml.matchAll(/<p:sp>[\s\S]*?<\/p:sp>/g)].flatMap((m) => {
    const ph = m[0].match(/<p:ph\b([^>]*?)\/?>/);
    return ph ? [{ shape: m[0], ph: (ph[1] ?? "").trim() }] : [];
  });
}

const isBody = (ph: string) =>
  /\bidx="\d+"/.test(ph) && (!/\btype="/.test(ph) || /\btype="(body|obj)"/.test(ph));

interface Candidate {
  file: string;
  xml: string;
  type: string;
  name: string;
  titleType?: string;
  body?: { shape: string; ph: string };
}

async function candidates(zip: JSZip): Promise<Candidate[]> {
  const files = Object.keys(zip.files)
    .filter((n) => /^ppt\/slideLayouts\/slideLayout\d+\.xml$/.test(n))
    .sort((a, b) => Number(a.match(/\d+/g)?.at(-1)) - Number(b.match(/\d+/g)?.at(-1)));
  return Promise.all(
    files.map(async (file) => {
      const xml = await read(zip, file);
      const phs = placeholders(xml);
      return {
        file,
        xml,
        type: xml.match(/<p:sldLayout\b[^>]*\stype="([^"]*)"/)?.[1] ?? "",
        name: xml.match(/<p:cSld\b[^>]*\bname="([^"]*)"/)?.[1] ?? "",
        titleType: phs.map((p) => p.ph.match(/\btype="(title|ctrTitle)"/)?.[1]).find(Boolean),
        body: phs.find((p) => isBody(p.ph)),
      };
    }),
  );
}

const isCover = (c: Candidate) =>
  c.type === "title" || c.titleType === "ctrTitle" || COVER_NAME.test(c.name);

/** How much a layout looks like "Title and Content"; the highest score wins, the first on a tie. */
function contentScore(c: Candidate): number {
  return (
    (c.type === "obj" ? 4 : 0) +
    (CONTENT_NAME.test(c.name) ? 3 : LOOSE_CONTENT_NAME.test(c.name) ? 1 : 0) -
    (isCover(c) ? 8 : 0)
  );
}

const best = <T>(items: T[], score: (t: T) => number) =>
  items.reduce<T | undefined>(
    (top, t) => (top === undefined || score(t) > score(top) ? t : top),
    undefined,
  );

/** The first `<a:lvl1pPr>` in a shape's list style or a master's body style. */
const level1 = (xml: string) => xml.match(/<a:lvl1pPr\b[^>]*(?:\/>|>[\s\S]*?<\/a:lvl1pPr>)/)?.[0];

function spacing(block: string | undefined, tag: string, size: number): number | undefined {
  const part = block?.match(new RegExp(`<a:${tag}>([\\s\\S]*?)</a:${tag}>`))?.[1];
  if (!part) return undefined;
  const pct = num(part.match(/<a:spcPct\b[^>]*>/)?.[0], "val");
  if (pct !== undefined) return (size * pct) / 100000;
  const pts = num(part.match(/<a:spcPts\b[^>]*>/)?.[0], "val");
  return pts === undefined ? undefined : pts / 100;
}

/** The content area of a layout, from the layout itself or else from its master. */
async function roomOf(zip: JSZip, layout: Candidate, body: { shape: string; ph: string }) {
  const rels = await read(
    zip,
    `${layout.file.replace("slideLayouts/", "slideLayouts/_rels/")}.rels`,
  );
  const masterFile = rels.match(/Target="\.\.\/slideMasters\/(slideMaster\d+\.xml)"/)?.[1];
  const master = masterFile ? await read(zip, `ppt/slideMasters/${masterFile}`) : "";
  const idx = attr(body.ph, "idx");
  const masterBody = placeholders(master).find(
    (p) => /\btype="body"/.test(p.ph) || (idx !== undefined && attr(p.ph, "idx") === idx),
  );
  const shapes = [body.shape, masterBody?.shape ?? ""];
  const xfrm = shapes
    .map((s) => s.match(/<a:off x="(-?\d+)" y="(-?\d+)"\/>\s*<a:ext cx="(\d+)" cy="(\d+)"\/>/))
    .find(Boolean);
  if (!xfrm) return null;
  const styles = [
    ...shapes.map((s) => level1(s.match(/<a:lstStyle>[\s\S]*?<\/a:lstStyle>/)?.[0] ?? "")),
    level1(master.match(/<p:bodyStyle>[\s\S]*?<\/p:bodyStyle>/)?.[0] ?? ""),
  ];
  const first = <T>(pick: (s: string | undefined) => T | undefined) =>
    styles.map(pick).find((v) => v !== undefined);
  const size = (first((s) => num(s?.match(/<a:defRPr\b[^>]*>/)?.[0], "sz")) ?? 1800) / 100;
  const bodyPr = shapes.map((s) => s.match(/<a:bodyPr\b[^>]*>/)?.[0]).filter(Boolean);
  const inset = (name: string, fallback: number) =>
    (bodyPr.map((b) => num(b, name)).find((v) => v !== undefined) ?? fallback) / EMU_PER_PT;
  const lnSpc = first((s) => spacing(s, "lnSpc", 1.2 * size));
  const marL = (first((s) => num(s?.match(/<a:lvl1pPr\b[^>]*>/)?.[0], "marL")) ?? 0) / EMU_PER_PT;
  return {
    width: Number(xfrm[3]) / EMU_PER_PT - inset("lIns", 91440) - inset("rIns", 91440) - marL,
    height: Number(xfrm[4]) / EMU_PER_PT - inset("tIns", 45720) - inset("bIns", 45720),
    line: lnSpc ?? 1.2 * size,
    before: first((s) => spacing(s, "spcBef", size)) ?? 0,
    char: CHAR_WIDTH * size,
  } satisfies Room;
}

/** The layouts the deck goes in, or null when the template has no layout for content. */
export async function findLayouts(zip: JSZip): Promise<TemplateLayouts | null> {
  const all = await candidates(zip);
  const usable = all.filter((c) => c.titleType && c.body);
  const content = best(usable, contentScore);
  if (!content?.titleType || !content.body) return null;
  const cover = best(
    all.filter((c) => c.titleType && isCover(c)),
    (c) => (c.type === "title" ? 2 : 0) + (c.titleType === "ctrTitle" ? 1 : 0),
  );
  return {
    content: {
      file: content.file,
      titleType: content.titleType,
      bodyPh: content.body.ph,
      room: await roomOf(zip, content, content.body),
    },
    cover: cover?.titleType
      ? { file: cover.file, titleType: cover.titleType }
      : { file: content.file, titleType: content.titleType },
  };
}

/** How many lines a point takes in the area: words wrapped as PowerPoint wraps them. */
function lines(text: string, perLine: number): number {
  let count = 1;
  let used = 0;
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const need = used ? used + 1 + word.length : word.length;
    if (need <= perLine) used = need;
    else {
      count += used ? Math.ceil(word.length / perLine) : Math.ceil(word.length / perLine) - 1;
      used = word.length % perLine || perLine;
    }
  }
  return count;
}

/**
 * The points in groups of at most `max` that each fit the content area; one point too big for it
 * stands alone. Without a known area: groups of `max`.
 */
export function fitPoints(points: string[], room: Room | null, max: number): string[][] {
  if (points.length === 0) return [points];
  if (!room)
    return Array.from({ length: Math.ceil(points.length / max) }, (_, i) =>
      points.slice(i * max, (i + 1) * max),
    );
  const perLine = Math.max(10, Math.floor(room.width / room.char));
  const groups: string[][] = [[]];
  let used = 0;
  for (const point of points) {
    const height = room.before + lines(point, perLine) * room.line;
    const group = groups.at(-1) ?? [];
    if (group.length && (used + height > room.height || group.length >= max)) {
      groups.push([point]);
      used = height;
    } else {
      group.push(point);
      used += height;
    }
  }
  return groups;
}
