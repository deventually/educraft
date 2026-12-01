/**
 * The red thread (BDB/BKE step 7): the coach reads every chapter one after the other, as an
 * assessor reads the dossier, and points out what contradicts itself between chapters and what
 * one chapter promises that another does not show. The pure half: the message and the code
 * checks on the answer.
 *
 * Anti-fabrication lives here, in code: a finding is kept only when each quote stands word for
 * word in the chapter it names, a contradiction quotes two different chapters, and its kind is
 * known. Quotes are stored in the chapter's own words, never the model's. Advice only.
 */
import { z } from "zod";
import { extractJson } from "~/lib/ai/structuredAnswer";
import { outcomeLabel } from "./format";
import { verbatimSpan } from "./quotes";
import type { DossierData } from "./types";

export const COHERENCE_PROMPT_ID = "portfolio-coherence@v1";

const COHERENCE_LIMITS = {
  /** Characters of one chapter that go along. */
  chapter: 30_000,
  findings: 6,
  quotes: 4,
  title: 160,
  explain: 600,
  quote: 400,
} as const;

export const COHERENCE_KINDS = ["contradiction", "promise"] as const;
export type CoherenceKind = (typeof COHERENCE_KINDS)[number];

export interface CoherenceFinding {
  kind: CoherenceKind;
  title: string;
  explain: string;
  /** In the chapters' own words, each with the outcome whose chapter it stands in. */
  quotes: { outcomeId: string; text: string }[];
}

/** The chapters with text, in the order of the framework, keyed H1, H2, … */
function keyedChapters(d: DossierData) {
  return d.framework.outcomes
    .flatMap((o) => {
      const text = d.chapters.find((c) => c.outcomeId === o.id)?.text.trim() ?? "";
      return text ? [{ outcome: o, text }] : [];
    })
    .map((c, i) => ({ ...c, key: `H${i + 1}` }));
}

/** The red thread needs at least two chapters to compare. */
export const coherenceReady = (d: DossierData) => keyedChapters(d).length >= 2;

/** A chapter cannot close or open the tags around it. */
const data = (s: string) => s.replace(/<(\/?)(chapter|dossier)/gi, "‹$1$2");

/** The user message: every chapter with text, keyed, with the outcome it belongs to. */
export function buildCoherenceMessage(d: DossierData): string {
  const chapters = keyedChapters(d).map(
    (c) =>
      `<chapter key="${c.key}" outcome="${data(outcomeLabel(c.outcome)).replace(/"/g, "'")}">\n${data(
        c.text.slice(0, COHERENCE_LIMITS.chapter),
      )}\n</chapter>`,
  );
  return `<dossier>\n${chapters.join("\n\n")}\n</dossier>`;
}

const RawAnswer = z.object({
  findings: z.array(
    z
      .object({
        kind: z.unknown(),
        title: z.unknown(),
        explain: z.unknown(),
        quotes: z.array(z.object({ chapter: z.unknown(), text: z.unknown() }).partial()),
      })
      .partial(),
  ),
});

const text = (v: unknown, max: number) =>
  typeof v === "string" && v.trim() && v.trim().length <= max ? v.trim() : null;

/**
 * The findings that survive the checks, and how many were dropped. `null` when the answer is no
 * JSON in the agreed shape.
 */
export function parseCoherenceAnswer(
  raw: string | null,
  d: DossierData,
): { findings: CoherenceFinding[]; dropped: number } | null {
  const parsed = raw === null ? null : RawAnswer.safeParse(extractJson(raw));
  if (!parsed?.success) return null;
  const chapters = new Map(keyedChapters(d).map((c) => [c.key, c]));
  const findings: CoherenceFinding[] = [];
  let dropped = 0;
  for (const f of parsed.data.findings) {
    const kind = COHERENCE_KINDS.find((k) => k === f.kind);
    const title = text(f.title, COHERENCE_LIMITS.title);
    const explain = text(f.explain, COHERENCE_LIMITS.explain);
    const quotes = (f.quotes ?? []).slice(0, COHERENCE_LIMITS.quotes).map((q) => {
      const chapter = typeof q.chapter === "string" ? chapters.get(q.chapter) : undefined;
      const span =
        chapter && typeof q.text === "string" ? verbatimSpan(q.text, chapter.text) : null;
      return chapter && span && span.length <= COHERENCE_LIMITS.quote
        ? { outcomeId: chapter.outcome.id, text: span }
        : null;
    });
    const kept = quotes.filter((q) => q !== null);
    const outcomes = new Set(kept.map((q) => q.outcomeId));
    const ok =
      kind &&
      title &&
      explain &&
      kept.length > 0 &&
      kept.length === quotes.length &&
      (kind !== "contradiction" || outcomes.size >= 2);
    if (!ok) {
      dropped++;
      continue;
    }
    if (findings.length < COHERENCE_LIMITS.findings)
      findings.push({ kind, title, explain, quotes: kept });
  }
  return { findings, dropped };
}
